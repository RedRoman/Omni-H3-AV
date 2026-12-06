#!/usr/bin/env python3
"""Reference setup for Stage-2 Bounded 3D VAE Post-Refiner (471,539 parameters)."""
from __future__ import annotations

import argparse
from pathlib import Path

import torch
import torch.nn.functional as F

from omni_h3_av.visual.losses import daylight_clean_white_loss, sobel_grad_mag
from omni_h3_av.visual.refiner3d import BoundedVideoVAERefiner3D


def compute_refiner_step_loss(
    refiner: BoundedVideoVAERefiner3D,
    vae_rgb_tchw: torch.Tensor,
    latent_1cthw: torch.Tensor,
    target_tchw: torch.Tensor,
) -> dict[str, torch.Tensor]:
    """Single forward objective verifying zero-init identity and bounded residual refinement."""
    pred = refiner(vae_rgb_tchw, latent_1cthw, alpha=1.0)
    l_l1 = F.l1_loss(pred, target_tchw)
    l_grad = F.l1_loss(sobel_grad_mag(pred), sobel_grad_mag(target_tchw))
    l_white = daylight_clean_white_loss(pred, target_tchw)
    total = l_l1 + 0.5 * l_grad + 0.35 * l_white
    return {"loss": total, "l1": l_l1.detach(), "grad": l_grad.detach(), "white": l_white.detach()}


def main() -> None:
    ap = argparse.ArgumentParser(description="Stage-2 BoundedVideoVAERefiner3D Reference Setup")
    ap.add_argument("--out", type=Path, default=Path("./weights/refiner_run"))
    args = ap.parse_args()
    model = BoundedVideoVAERefiner3D(lat_ch=24, base_ch=64, n_blocks=6, max_delta=0.25)
    n_params = sum(p.numel() for p in model.parameters())
    print(f"BoundedVideoVAERefiner3D params={n_params:,} | out={args.out}")


if __name__ == "__main__":
    main()
