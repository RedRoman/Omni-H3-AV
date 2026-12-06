"""Long-video seam continuity, chroma stability, and sharpness retention metrics (pure NumPy/SciPy)."""
from __future__ import annotations

import numpy as np
from scipy.ndimage import laplace


def _downsample_grid(arr_thw: np.ndarray, grid_h: int = 8, grid_w: int = 8) -> np.ndarray:
    """Area-average `[T, H, W]` onto an `[T, grid_h, grid_w]` grid without OpenCV."""
    t, h, w = arr_thw.shape
    hy = h - (h % grid_h)
    wx = w - (w % grid_w)
    trimmed = arr_thw[:, :hy, :wx]
    return trimmed.reshape(t, grid_h, hy // grid_h, grid_w, wx // grid_w).mean(axis=(2, 4))


def compute_seam_continuity_metrics(
    frames_u8: np.ndarray,
    seam_frames: list[int],
    shot_ranges: list[tuple[int, int]],
) -> dict[str, float]:
    """Compute seam jump ratios, intra-shot chroma drift, and seam sharpness ratios."""
    t_total = len(frames_u8)
    f = frames_u8.astype(np.float32) / 255.0
    diffs = np.abs(f[1:] - f[:-1]).mean(axis=(1, 2, 3))

    cb = -0.168736 * f[..., 0] - 0.331264 * f[..., 1] + 0.5 * f[..., 2]
    cr = 0.5 * f[..., 0] - 0.418688 * f[..., 1] - 0.081312 * f[..., 2]
    cb_m = cb.mean(axis=(1, 2))
    cr_m = cr.mean(axis=(1, 2))
    glob_cbcr_diff = np.abs(cb_m[1:] - cb_m[:-1]) + np.abs(cr_m[1:] - cr_m[:-1])

    cb_8 = _downsample_grid(cb, 8, 8)
    cr_8 = _downsample_grid(cr, 8, 8)
    blk_cbcr_diff = (np.abs(cb_8[1:] - cb_8[:-1]) + np.abs(cr_8[1:] - cr_8[:-1])).mean(axis=(1, 2))

    cut_set = {s for s, _ in shot_ranges if s > 0}
    seam_idxs = sorted({k for sf in seam_frames for k in (sf - 1, sf) if 0 <= k < t_total - 1 and (k + 1) not in cut_set})
    seam_set = set(seam_idxs)
    inter_idxs = [k for k in range(t_total - 1) if k not in seam_set and (k + 1) not in cut_set]

    drifts = []
    for s0, e0 in shot_ranges:
        if e0 - s0 < 51:
            continue
        blk_cb = [float(cb_m[i : i + 17].mean()) for i in range(s0, e0 - 16, 17)]
        blk_cr = [float(cr_m[i : i + 17].mean()) for i in range(s0, e0 - 16, 17)]
        drifts.append(float(np.std(blk_cb) + np.std(blk_cr)))
    intra_drift = float(np.mean(drifts)) if drifts else 0.0

    gray = 0.299 * f[..., 0] + 0.587 * f[..., 1] + 0.114 * f[..., 2]
    lap_vars = [float(np.var(laplace(gray[i] * 255.0))) for i in range(t_total)]
    seam_sharp = float(np.mean([lap_vars[sf] for sf in seam_frames if 0 <= sf < t_total])) if seam_frames else 0.0
    all_sharp = float(np.mean(lap_vars)) if lap_vars else 1e-6

    def _pair(arr: np.ndarray) -> tuple[float, float, float]:
        sv = float(arr[seam_idxs].mean()) if seam_idxs else 0.0
        iv = float(arr[inter_idxs].mean()) if inter_idxs else 1e-9
        return sv, iv, sv / max(iv, 1e-9)

    df_s, df_i, df_r = _pair(diffs)
    cb_s, cb_i, cb_r = _pair(glob_cbcr_diff)
    b8_s, b8_i, b8_r = _pair(blk_cbcr_diff)

    return {
        "n_frames": float(t_total),
        "n_seam_transitions": float(len(seam_idxs)),
        "abs_seam_df_255": round(df_s * 255.0, 4),
        "abs_inter_df_255": round(df_i * 255.0, 4),
        "seam_df_ratio": round(df_r, 4),
        "abs_glob_cbcr_255": round(cb_s * 255.0, 4),
        "seam_cbcr_ratio": round(cb_r, 4),
        "abs_8x8_cbcr_255": round(b8_s * 255.0, 4),
        "seam_8x8_cbcr_ratio": round(b8_r, 4),
        "intra_shot_color_drift_01": round(intra_drift, 5),
        "seam_sharp_ratio": round(seam_sharp / max(all_sharp, 1e-6), 4),
    }
