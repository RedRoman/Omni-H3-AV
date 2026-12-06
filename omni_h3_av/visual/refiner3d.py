"""Bounded 3D VAE Post-Refiner (471,539 parameters, max pixel delta clamped to |ΔI| <= 0.25)."""
from __future__ import annotations

try:
    import torch
    import torch.nn as nn
    import torch.nn.functional as F
except ImportError as exc:  # pragma: no cover - optional runtime dependency
    raise ImportError("PyTorch is required to instantiate visual neural modules.") from exc


class SpatialTemporalResBlock(nn.Module):
    """Factorized 2D spatial + optional 1D temporal residual block with Squeeze-Excitation."""

    def __init__(self, ch: int, use_temporal: bool = True) -> None:
        super().__init__()
        self.conv1 = nn.Conv2d(ch, ch, 3, 1, 1)
        self.act = nn.SiLU(inplace=True)
        self.conv2 = nn.Conv2d(ch, ch, 3, 1, 1)
        self.se = nn.Sequential(
            nn.AdaptiveAvgPool2d(1),
            nn.Conv2d(ch, ch // 4, 1),
            nn.SiLU(inplace=True),
            nn.Conv2d(ch // 4, ch, 1),
            nn.Sigmoid(),
        )
        self.use_temporal = use_temporal
        if use_temporal:
            self.t_conv = nn.Conv1d(ch, ch, kernel_size=3, padding=1, groups=ch)
            nn.init.zeros_(self.t_conv.weight)
            nn.init.zeros_(self.t_conv.bias)

    def forward(self, x: torch.Tensor) -> torch.Tensor:
        """Apply residual spatial filtering, channel gating, and optional 1D temporal mixing."""
        h = self.conv2(self.act(self.conv1(x)))
        h = h * self.se(h)
        if self.use_temporal and x.shape[0] > 1:
            t, c, hh, ww = h.shape
            ht = h.permute(2, 3, 1, 0).reshape(hh * ww, c, t)
            ht = self.t_conv(ht).reshape(hh, ww, c, t).permute(3, 2, 0, 1)
            h = h + ht
        return x + 0.5 * h


class BoundedVideoVAERefiner3D(nn.Module):
    """Zero-initialized high-frequency detail & subtitle post-refiner for Open-H3 Video VAE.

    Args:
        lat_ch: Latent channel dimension of Open-H3 Video VAE (default 24).
        base_ch: Internal residual channel width (default 64).
        n_blocks: Number of factorized residual blocks (default 6; odd layers enable 1D temporal conv).
        max_delta: Maximum allowed per-pixel correction before alpha blending (default 0.25).
    """

    def __init__(
        self,
        lat_ch: int = 24,
        base_ch: int = 64,
        n_blocks: int = 6,
        max_delta: float = 0.25,
    ) -> None:
        super().__init__()
        self.max_delta = float(max_delta)
        self.lat_proj = nn.Conv2d(lat_ch, 16, kernel_size=1)
        self.in_conv = nn.Conv2d(3 + 3 + 16, base_ch, kernel_size=3, padding=1)
        self.blocks = nn.ModuleList(
            [SpatialTemporalResBlock(base_ch, use_temporal=(i % 2 == 1)) for i in range(n_blocks)]
        )
        self.out_act = nn.SiLU(inplace=True)
        self.out_conv = nn.Conv2d(base_ch, 3, kernel_size=3, padding=1)
        # Strict zero-init guarantees exact identity pass-through at initialization.
        nn.init.zeros_(self.out_conv.weight)
        nn.init.zeros_(self.out_conv.bias)

    def forward(
        self,
        rgb_tchw: torch.Tensor,
        z_1cthw: torch.Tensor,
        alpha: float = 1.0,
    ) -> torch.Tensor:
        """Refine decoded VAE frames `[T, 3, H, W]` in `[0, 1]` conditioned on latent `[1, 24, T_l, H_l, W_l]`."""
        t_pix, _, hh, ww = rgb_tchw.shape
        z_t = F.interpolate(z_1cthw.float(), size=(t_pix, hh, ww), mode="trilinear", align_corners=False)
        z_tchw = z_t[0].permute(1, 0, 2, 3).contiguous()
        z_feat = self.lat_proj(z_tchw)
        hf = (rgb_tchw - F.avg_pool2d(rgb_tchw, 5, 1, 2)) * 4.0
        h = self.in_conv(torch.cat([rgb_tchw * 2.0 - 1.0, hf, z_feat], dim=1))
        for blk in self.blocks:
            h = blk(h)
        delta = self.max_delta * torch.tanh(self.out_conv(self.out_act(h)))
        return (rgb_tchw + float(alpha) * delta).clamp(0.0, 1.0)
