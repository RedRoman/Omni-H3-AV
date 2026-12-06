"""32 kHz Complex-STFT Band-Split Dual-Path Conformer Front-End (Band-Split GridNet)."""
from __future__ import annotations

import math

try:
    import torch
    import torch.nn as nn
    import torch.nn.functional as F
except ImportError as exc:  # pragma: no cover - optional runtime dependency
    raise ImportError("PyTorch is required to instantiate BandSplitGridNet.") from exc


SAMPLE_RATE = 32000

# 24 psychoacoustic sub-bands partitioning all 513 STFT bins (0..16 kHz at 31.25 Hz/bin).
BAND_WIDTHS: tuple[int, ...] = (
    4, 4, 4, 4, 4, 4, 4, 4,      # 0..1000 Hz (125 Hz/band -> fundamental pitch & warmth)
    8, 8, 8, 8, 8, 8, 8, 8,      # 1000..3000 Hz (250 Hz/band -> vowel formants)
    32, 32, 32, 32,              # 3000..7000 Hz (consonants & sibilance)
    64, 64, 64, 97,              # 7000..16000 Hz (studio air & hiss band)
)
assert sum(BAND_WIDTHS) == 513


class RealBasisSTFT(nn.Module):
    """Real-valued DCT/DST basis STFT/iSTFT avoiding complex-tensor device incompatibilities."""

    def __init__(self, n_fft: int = 1024, hop_length: int = 256) -> None:
        super().__init__()
        self.n_fft = n_fft
        self.hop = hop_length
        n = torch.arange(n_fft, dtype=torch.float32)
        k = torch.arange(n_fft // 2 + 1, dtype=torch.float32)[:, None]
        win = torch.hann_window(n_fft, periodic=True)
        angles = 2.0 * math.pi * k * n[None, :] / float(n_fft)
        self.register_buffer("cos_ana", torch.cos(angles) * win[None, :])
        self.register_buffer("sin_ana", -torch.sin(angles) * win[None, :])

        scale = torch.full((n_fft // 2 + 1,), 2.0 / float(n_fft), dtype=torch.float32)
        scale[0] = 1.0 / float(n_fft)
        if n_fft % 2 == 0:
            scale[-1] = 1.0 / float(n_fft)
        self.register_buffer("cos_syn", torch.cos(angles) * win[None, :] * scale[:, None])
        self.register_buffer("sin_syn", -torch.sin(angles) * win[None, :] * scale[:, None])
        self.register_buffer("win_sq", win * win)

    def stft(self, wav: torch.Tensor) -> tuple[torch.Tensor, torch.Tensor]:
        """Analyze waveform `[B, L]` into real and imaginary STFT tensors `[B, 513, T]`."""
        x = F.pad(wav, (self.n_fft // 2, self.n_fft // 2), mode="reflect")
        re = F.conv1d(x[:, None, :], self.cos_ana[:, None, :], stride=self.hop)
        im = F.conv1d(x[:, None, :], self.sin_ana[:, None, :], stride=self.hop)
        return re, im

    def istft(self, re: torch.Tensor, im: torch.Tensor, length: int) -> torch.Tensor:
        """Synthesize waveform `[B, length]` via overlap-add iSTFT."""
        b, _, t = re.shape
        out_len = (t - 1) * self.hop + self.n_fft
        frames = F.conv_transpose1d(re, self.cos_syn[:, None, :], stride=self.hop) + F.conv_transpose1d(
            im, self.sin_syn[:, None, :], stride=self.hop
        )
        wsum = F.conv_transpose1d(
            self.win_sq[None, None, :].expand(b, -1, -1),
            torch.ones(1, 1, t, device=re.device, dtype=re.dtype),
            stride=self.hop,
        )
        # Compute window normalization envelope cleanly
        ones = torch.ones((1, 1, t), device=re.device, dtype=re.dtype)
        env = F.conv_transpose1d(ones, self.win_sq[None, None, :], stride=self.hop)
        wav = frames[:, 0, :out_len] / env[0, 0, :out_len].clamp_min(1e-6)
        start = self.n_fft // 2
        return wav[:, start : start + length]


class ConformerAxisBlock(nn.Module):
    """Pre-norm Multi-Head Self-Attention + optional Depthwise Conv + SwiGLU FFN."""

    def __init__(self, d: int, heads: int = 8, conv_k: int = 7, use_conv: bool = True) -> None:
        super().__init__()
        self.use_conv = use_conv
        self.n1 = nn.LayerNorm(d)
        self.attn = nn.MultiheadAttention(d, heads, batch_first=True)
        if use_conv:
            self.nc = nn.LayerNorm(d)
            self.pw1 = nn.Conv1d(d, d * 2, 1)
            self.dw = nn.Conv1d(d, d, conv_k, padding=conv_k // 2, groups=d)
            self.gn = nn.GroupNorm(8, d)
            self.pw2 = nn.Conv1d(d, d, 1)
        self.n2 = nn.LayerNorm(d)
        self.ff = nn.Sequential(nn.Linear(d, d * 3), nn.SiLU(), nn.Linear(d * 3, d))

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        h = self.n1(x)
        x = x + self.attn(h, h, h, need_weights=False)[0]
        if self.use_conv:
            c = self.nc(x).transpose(1, 2)
            a, b = self.pw1(c).chunk(2, dim=1)
            c = a * torch.sigmoid(b)
            c = F.silu(self.gn(self.dw(c)))
            x = x + self.pw2(c).transpose(1, 2)
        x = x + self.ff(self.n2(x))
        return x


class DualPathBandTimeBlock(nn.Module):
    """Alternating cross-band attention and temporal Conformer refinement."""

    def __init__(self, d: int = 320, heads: int = 8) -> None:
        super().__init__()
        self.band_blk = ConformerAxisBlock(d, heads=heads, conv_k=3, use_conv=False)
        self.time_blk = ConformerAxisBlock(d, heads=heads, conv_k=7, use_conv=True)

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        b, k, t, d = x.shape
        xb = x.permute(0, 2, 1, 3).reshape(b * t, k, d)
        xb = self.band_blk(xb).reshape(b, t, k, d).permute(0, 2, 1, 3)
        xt = xb.reshape(b * k, t, d)
        return self.time_blk(xt).reshape(b, k, t, d)


class BandSplitGridNet(nn.Module):
    """24-band 32 kHz Complex-STFT Band-Split Dual-Path Conformer speech enhancer."""

    def __init__(
        self,
        d_model: int = 320,
        n_layers: int = 8,
        heads: int = 8,
        comp_exp: float = 0.3,
    ) -> None:
        super().__init__()
        self.stft_mod = RealBasisSTFT(1024, 256)
        self.band_widths = BAND_WIDTHS
        self.n_bands = len(BAND_WIDTHS)
        self.comp_exp = float(comp_exp)

        self.band_in = nn.ModuleList(
            [nn.Sequential(nn.LayerNorm(3 * bw), nn.Linear(3 * bw, d_model)) for bw in BAND_WIDTHS]
        )
        self.band_pos = nn.Parameter(torch.randn(1, self.n_bands, 1, d_model) * 0.02)
        self.blocks = nn.ModuleList([DualPathBandTimeBlock(d_model, heads=heads) for _ in range(n_layers)])
        self.out_norm = nn.LayerNorm(d_model)
        self.band_out = nn.ModuleList(
            [nn.Sequential(nn.Linear(d_model, d_model), nn.SiLU(), nn.Linear(d_model, 4 * bw)) for bw in BAND_WIDTHS]
        )
        for head in self.band_out:
            nn.init.zeros_(head[-1].weight)
            nn.init.zeros_(head[-1].bias)

    def forward(self, wav_lq: torch.Tensor) -> torch.Tensor:
        """Enhance `[B, L]` 32 kHz waveform using complex ratio masks plus residual prediction."""
        b, length = wav_lq.shape
        re, im = self.stft_mod.stft(wav_lq)
        mag = torch.sqrt(re * re + im * im + 1e-7)
        scale = mag.pow(self.comp_exp) / (mag + 1e-7)
        re_c = re * scale
        im_c = im * scale
        mag_c = mag.pow(self.comp_exp)

        feats = []
        idx = 0
        for bi, bw in enumerate(self.band_widths):
            sub_re = re_c[:, idx : idx + bw, :]
            sub_im = im_c[:, idx : idx + bw, :]
            sub_mg = mag_c[:, idx : idx + bw, :]
            cat = torch.cat([sub_re, sub_im, sub_mg], dim=1).transpose(1, 2)
            feats.append(self.band_in[bi](cat))
            idx += bw

        x = torch.stack(feats, dim=1) + self.band_pos
        for blk in self.blocks:
            x = blk(x)
        x = self.out_norm(x)

        out_re_c, out_im_c = [], []
        idx = 0
        for bi, bw in enumerate(self.band_widths):
            pred = self.band_out[bi](x[:, bi, :, :]).transpose(1, 2)
            mr, mi, rr, ri = pred.chunk(4, dim=1)
            sub_re = re_c[:, idx : idx + bw, :]
            sub_im = im_c[:, idx : idx + bw, :]
            out_re_c.append(mr * sub_re - mi * sub_im + rr)
            out_im_c.append(mr * sub_im + mi * sub_re + ri)
            idx += bw

        y_re_c = torch.cat(out_re_c, dim=1)
        y_im_c = torch.cat(out_im_c, dim=1)
        ym_c = torch.sqrt(y_re_c * y_re_c + y_im_c * y_im_c + 1e-7)
        inv_scale = ym_c.pow(1.0 / self.comp_exp) / (ym_c + 1e-7)
        return self.stft_mod.istft(y_re_c * inv_scale, y_im_c * inv_scale, length)
