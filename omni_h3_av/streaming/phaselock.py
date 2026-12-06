"""Training-free 3x17 VAE phase-locking, progressive AdaLN masking, and ShotMemoryBank."""
from __future__ import annotations

from dataclasses import dataclass
from typing import Iterable

import numpy as np
from scipy.ndimage import uniform_filter


@dataclass(frozen=True)
class PhaseLockConfig:
    """Configuration for Open-H3 3x17 temporal phase-locked chunk streaming."""

    window_frames: int = 73
    stride_frames: int = 51
    overlap_frames: int = 22
    clip_unit_frames: int = 17
    overlap_tokens: int = 7
    pin_tokens: int = 5
    ramp_tokens: int = 2
    pixel_feather_frames: int = 5

    def __post_init__(self) -> None:
        if self.stride_frames % self.clip_unit_frames != 0:
            raise ValueError(
                f"stride_frames ({self.stride_frames}) must be an integer multiple of "
                f"clip_unit_frames ({self.clip_unit_frames}) to enforce zero VAE encoder phase shift."
            )
        if self.window_frames - self.stride_frames != self.overlap_frames:
            raise ValueError("window_frames - stride_frames must equal overlap_frames.")
        if self.pin_tokens + self.ramp_tokens > self.overlap_tokens:
            raise ValueError("pin_tokens + ramp_tokens cannot exceed overlap_tokens.")


def frames_to_latent_tokens(num_frames: int, clip_unit: int = 17) -> int:
    """Open-H3 3D Video VAE temporal compression map: 17n + 5 frames <-> 5n + 2 latent tokens."""
    if num_frames <= 0:
        return 0
    if num_frames == 1:
        return 1
    return 1 + int(np.ceil((num_frames - 1) / float(clip_unit) * 5.0))


def build_progressive_adaln_mask(
    num_lat_tokens: int = 22,
    overlap_tokens: int = 7,
    pin_tokens: int = 5,
    ramp_tokens: int = 2,
    is_continuation: bool = True,
) -> np.ndarray:
    """Construct the per-row AdaLN denoise mask `m in [0, 1]^T_lat` (Eq. 4 in the paper)."""
    mask = np.ones((num_lat_tokens,), dtype=np.float32)
    if not is_continuation or overlap_tokens <= 0:
        return mask

    pin_n = min(pin_tokens, num_lat_tokens)
    mask[:pin_n] = 0.0
    if ramp_tokens > 0:
        # Match Eq. (4) canonical weights [0.35, 0.70] when ramp_tokens == 2; general smooth grid otherwise.
        if ramp_tokens == 2:
            ramp_vals = np.array([0.35, 0.70], dtype=np.float32)
        else:
            ramp_vals = np.linspace(1.0 / (ramp_tokens + 1), ramp_tokens / (ramp_tokens + 1), ramp_tokens, dtype=np.float32)
        end_ramp = min(pin_n + ramp_tokens, num_lat_tokens)
        mask[pin_n:end_ramp] = ramp_vals[: end_ramp - pin_n]
    return mask


def plan_shot_windows(
    total_frames: int,
    scene_cuts: Iterable[int] = (),
    config: PhaseLockConfig | None = None,
) -> list[dict]:
    """Plan shot-aware phase-locked `(start, end, commit_start)` windows respecting hard cuts."""
    cfg = config or PhaseLockConfig()
    cuts = sorted({int(c) for c in scene_cuts if 0 < int(c) < total_frames})
    shot_bounds = [0, *cuts, total_frames]

    windows: list[dict] = []
    for shot_idx in range(len(shot_bounds) - 1):
        s0 = shot_bounds[shot_idx]
        e0 = shot_bounds[shot_idx + 1]
        pos = s0
        local_chunk = 0
        while pos < e0:
            win_end = min(pos + cfg.window_frames, e0)
            is_cont = local_chunk > 0
            overlap = cfg.overlap_frames if is_cont else 0
            commit_start = pos + max(0, overlap - cfg.pixel_feather_frames) if is_cont else pos
            windows.append(
                {
                    "shot_index": shot_idx,
                    "chunk_index": len(windows),
                    "shot_chunk_index": local_chunk,
                    "start": pos,
                    "end": win_end,
                    "commit_start": commit_start,
                    "overlap_frames": overlap,
                    "is_continuation": is_cont,
                }
            )
            if win_end >= e0:
                break
            pos += cfg.stride_frames
            local_chunk += 1
    return windows


def _rgb_to_luma_hsv_proxy(frames_u8: np.ndarray) -> tuple[np.ndarray, np.ndarray]:
    """Compute luma proxy and crude colorfulness proxy `[T, H', W']` purely in NumPy."""
    f = frames_u8.astype(np.float32)
    # Strided crop over active central area (ignores black letterboxes/pillarboxes)
    _, h, w, _ = f.shape
    y0, y1 = int(h * 0.10), int(h * 0.90)
    x0, x1 = int(w * 0.18), int(w * 0.82)
    step_h = max(1, (y1 - y0) // 48)
    step_w = max(1, (x1 - x0) // 64)
    crop = f[:, y0:y1:step_h, x0:x1:step_w, :]
    luma = 0.299 * crop[..., 0] + 0.587 * crop[..., 1] + 0.114 * crop[..., 2]
    sat = (crop.max(axis=-1) - crop.min(axis=-1)) / (crop.max(axis=-1) + 1.0)
    return luma, sat


def detect_scene_cuts_median(
    frames_u8: np.ndarray,
    min_shot_len: int = 24,
    med_window: int = 7,
    luma_thresh: float = 26.0,
    hsv_thresh: float = 0.26,
) -> list[int]:
    """Flicker-immune temporal median scene-cut detector.

    Rejects 1--4 frame nitrate flashes while snapping to genuine editorial cuts.
    """
    n_frames = len(frames_u8)
    if n_frames < max(2 * min_shot_len, 2 * med_window + 2):
        return []

    luma, sat = _rgb_to_luma_hsv_proxy(frames_u8)
    half = max(3, int(med_window))
    scores = np.zeros((n_frames,), dtype=np.float32)
    triggered = np.zeros((n_frames,), dtype=bool)
    for t in range(half, n_frames - half + 1):
        luma_pre = np.median(luma[t - half : t], axis=0)
        luma_post = np.median(luma[t : t + half], axis=0)
        sat_pre = np.median(sat[t - half : t], axis=0)
        sat_post = np.median(sat[t : t + half], axis=0)

        diff_luma = float(np.mean(np.abs(luma_post - luma_pre)))
        diff_sat = float(np.mean(np.abs(sat_post - sat_pre)))
        scores[t] = diff_luma + 60.0 * diff_sat
        if diff_luma >= luma_thresh or (diff_luma >= 0.72 * luma_thresh and diff_sat >= hsv_thresh):
            triggered[t] = True

    cuts: list[int] = []
    last_cut = 0
    t = max(min_shot_len, half)
    while t < n_frames - max(min_shot_len, half):
        if triggered[t] and (t - last_cut >= min_shot_len):
            hi = min(n_frames - min_shot_len, t + half + 1)
            peak_t = t + int(np.argmax(scores[t:hi]))
            cuts.append(peak_t)
            last_cut = peak_t
            t = peak_t + min_shot_len
            continue
        t += 1
    return cuts


def cosine_feather_overlap(
    prev_tail: np.ndarray,
    curr_head: np.ndarray,
    feather_frames: int = 5,
) -> np.ndarray:
    """Blend overlapping frame block `[K, H, W, C]` smoothly across interior feather span."""
    k = min(len(prev_tail), len(curr_head), feather_frames)
    if k <= 0:
        return curr_head.copy()
    weights = 0.5 * (1.0 - np.cos(np.pi * (np.arange(k, dtype=np.float32) + 0.5) / float(k)))
    w = weights.reshape(-1, 1, 1, 1)
    blended = (1.0 - w) * prev_tail[:k].astype(np.float32) + w * curr_head[:k].astype(np.float32)
    if prev_tail.dtype == np.uint8:
        return np.clip(np.round(blended), 0, 255).astype(np.uint8)
    return blended.astype(prev_tail.dtype)


class ShotMemoryBank:
    """Compact shot appearance memory for Lab chroma anchoring on camera re-entry."""

    def __init__(self, match_thresh: float = 0.14) -> None:
        self.match_thresh = float(match_thresh)
        self._shots: dict[int, dict[str, np.ndarray]] = {}

    @staticmethod
    def _descriptor(frame_rgb_u8: np.ndarray) -> np.ndarray:
        f = frame_rgb_u8.astype(np.float32) / 255.0
        sm = uniform_filter(f, size=(max(1, f.shape[0] // 16), max(1, f.shape[1] // 16), 1))
        grid = sm[:: max(1, sm.shape[0] // 8), :: max(1, sm.shape[1] // 8), :][:8, :8, :]
        # Luma-normalized structural fingerprint invariant to mild exposure drift
        g_luma = 0.299 * grid[..., 0] + 0.587 * grid[..., 1] + 0.114 * grid[..., 2]
        norm = g_luma - float(np.mean(g_luma))
        denom = float(np.linalg.norm(norm)) + 1e-6
        return (norm / denom).ravel()

    @staticmethod
    def _chroma_mean(frame_rgb_u8: np.ndarray) -> np.ndarray:
        f = frame_rgb_u8.astype(np.float32) / 255.0
        cb = -0.168736 * f[..., 0] - 0.331264 * f[..., 1] + 0.5 * f[..., 2]
        cr = 0.5 * f[..., 0] - 0.418688 * f[..., 1] - 0.081312 * f[..., 2]
        return np.array([float(cb.mean()), float(cr.mean())], dtype=np.float32)

    def register_shot(self, shot_id: int, frame_rgb_u8: np.ndarray) -> None:
        """Record structural signature and mean `(Cb, Cr)` chroma anchor for a shot."""
        self._shots[int(shot_id)] = {
            "desc": self._descriptor(frame_rgb_u8),
            "cbcr": self._chroma_mean(frame_rgb_u8),
        }

    def match_shot(self, frame_rgb_u8: np.ndarray) -> int | None:
        """Return matching prior shot_id on re-entry if structural distance is below threshold."""
        if not self._shots:
            return None
        q = self._descriptor(frame_rgb_u8)
        best_id: int | None = None
        best_dist = float("inf")
        for sid, entry in self._shots.items():
            dist = float(np.mean(np.abs(q - entry["desc"])))
            if dist < best_dist:
                best_dist = dist
                best_id = sid
        if best_id is not None and best_dist <= self.match_thresh:
            return best_id
        return None

    def align_chroma(self, frame_rgb_u8: np.ndarray, shot_id: int, strength: float = 0.85) -> np.ndarray:
        """Shift global `(Cb, Cr)` bias of a re-entering shot toward its stored anchor."""
        if shot_id not in self._shots:
            return frame_rgb_u8
        target_cbcr = self._shots[shot_id]["cbcr"]
        cur_cbcr = self._chroma_mean(frame_rgb_u8)
        dcb, dcr = float(target_cbcr[0] - cur_cbcr[0]) * strength, float(target_cbcr[1] - cur_cbcr[1]) * strength

        f = frame_rgb_u8.astype(np.float32) / 255.0
        y = 0.299 * f[..., 0] + 0.587 * f[..., 1] + 0.114 * f[..., 2]
        cb = -0.168736 * f[..., 0] - 0.331264 * f[..., 1] + 0.5 * f[..., 2] + dcb
        cr = 0.5 * f[..., 0] - 0.418688 * f[..., 1] - 0.081312 * f[..., 2] + dcr
        r = y + 1.402 * cr
        g = y - 0.344136 * cb - 0.714136 * cr
        b = y + 1.772 * cb
        out = np.stack([r, g, b], axis=-1)
        return np.clip(np.round(out * 255.0), 0, 255).astype(np.uint8)
