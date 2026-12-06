#!/usr/bin/env python3
"""Long-video PhaseLock-NativeMask + ShotMemoryBank streaming inference reference driver.

Demonstrates how Open-H3 Video DiT integrates:
  1. Flicker-immune 7-frame median scene-cut detection (`detect_scene_cuts_median`),
  2. Exact 3x17 stride planning (`plan_shot_windows`),
  3. Per-row AdaLN progressive denoise masking (`build_progressive_adaln_mask`),
  4. Compact `ShotMemoryBank` chroma anchoring on shot re-entry, and
  5. Optional `BoundedVideoVAERefiner3D` post-decoding (`alpha = 0.35`).
"""
from __future__ import annotations

import argparse
from pathlib import Path

import numpy as np

from omni_h3_av.streaming.phaselock import (
    PhaseLockConfig,
    ShotMemoryBank,
    build_progressive_adaln_mask,
    cosine_feather_overlap,
    detect_scene_cuts_median,
    plan_shot_windows,
)


def parse_args() -> argparse.Namespace:
    ap = argparse.ArgumentParser(description="Omni-H3-AV Training-Free PhaseLock-NativeMask Video Driver")
    ap.add_argument("--input", type=Path, required=True, help="Input degraded video (.mp4)")
    ap.add_argument("--output", type=Path, required=True, help="Output restored video (.mp4)")
    ap.add_argument("--model-dir", type=Path, default=Path("./models/Open-H3"), help="Open-H3 base checkpoints")
    ap.add_argument("--lora-path", type=Path, default=Path("./weights/omni_h3_av_visual_lora_r128.safetensors"))
    ap.add_argument("--refiner-path", type=Path, default=None, help="Optional BoundedVideoVAERefiner3D checkpoint")
    ap.add_argument("--refiner-alpha", type=float, default=0.35)
    ap.add_argument("--mode", choices=("phaselock", "bin7_feather", "pixel", "hard"), default="phaselock")
    ap.add_argument("--shotmem", action="store_true", help="Enable ShotMemoryBank on scene re-entry")
    ap.add_argument("--steps", type=int, default=28)
    ap.add_argument("--cfg-scale", type=float, default=1.0)
    ap.add_argument("--seed", type=int, default=42)
    return ap.parse_args()


def main() -> None:
    args = parse_args()
    import cv2  # noqa: PLC0415
    import torch  # noqa: PLC0415
    from safetensors.torch import load_file  # noqa: PLC0415

    if not args.model_dir.exists():
        raise FileNotFoundError(
            f"Open-H3 model directory not found at {args.model_dir}. "
            "See weights/README.md for open-weight backbone setup."
        )

    cap = cv2.VideoCapture(str(args.input))
    frames = []
    while True:
        ok, bgr = cap.read()
        if not ok:
            break
        frames.append(cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB))
    cap.release()
    if not frames:
        raise RuntimeError(f"Decoded 0 frames from {args.input}")

    frames_u8 = np.stack(frames, axis=0)
    cuts = detect_scene_cuts_median(frames_u8, min_shot_len=24, med_window=7)
    cfg = PhaseLockConfig()
    windows = plan_shot_windows(len(frames_u8), scene_cuts=cuts, config=cfg)

    shot_bank = ShotMemoryBank() if args.shotmem else None
    mask_cont = build_progressive_adaln_mask(
        num_lat_tokens=22,
        overlap_tokens=cfg.overlap_tokens,
        pin_tokens=cfg.pin_tokens,
        ramp_tokens=cfg.ramp_tokens,
        is_continuation=True,
    )

    refiner = None
    if args.refiner_path is not None:
        from omni_h3_av.visual.refiner3d import BoundedVideoVAERefiner3D  # noqa: PLC0415

        refiner = BoundedVideoVAERefiner3D().eval()
        refiner.load_state_dict(load_file(str(args.refiner_path), device="cpu"), strict=True)

    print(
        f"Planned {len(windows)} chunks ({len(cuts)} cuts) in mode={args.mode} "
        f"| steps={args.steps} | cfg={args.cfg_scale} | refiner={'on' if refiner else 'off'} "
        f"| mask_cont={np.round(mask_cont, 2).tolist()}"
    )
    # Connect `windows`, `mask_cont`, `cosine_feather_overlap`, `shot_bank`, and optional `refiner`
    # to your Open-H3 Video DiT / VAE runtime loop here (see README.md).
    _ = (torch.float32, cosine_feather_overlap, shot_bank)


if __name__ == "__main__":
    main()
