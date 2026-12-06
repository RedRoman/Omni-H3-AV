#!/usr/bin/env python3
"""Reference training loop setup for Stage-1 Visual DiT LoRA with pixel-space daylight & stroke guards."""
from __future__ import annotations

import argparse
from pathlib import Path

import torch
import torch.nn.functional as F

from omni_h3_av.visual.losses import (
    anti_clutter_excess_grad_loss,
    daylight_clean_white_loss,
    sobel_grad_mag,
)


def compute_visual_lora_objective(
    v_pred: torch.Tensor,
    v_target: torch.Tensor,
    x_sigma: torch.Tensor,
    sigma: torch.Tensor,
    decode_fn,
    target_rgb: torch.Tensor,
    subtitle_mask: torch.Tensor | None = None,
    lambda_white: float = 0.35,
    lambda_clutter: float = 0.25,
    lambda_text: float = 0.50,
) -> dict[str, torch.Tensor]:
    """Evaluate flow-matching velocity loss + decoded pixel-space neutrality & stroke guards (Eqs. 1-3)."""
    l_vel = F.mse_loss(v_pred, v_target)
    sig = sigma.view(-1, 1, 1, 1, 1)
    z0_hat = x_sigma - sig * v_pred
    pred_rgb = decode_fn(z0_hat)

    # Reshape [B, 3, T, H, W] -> [B*T, 3, H, W] if 5D video clip
    if pred_rgb.ndim == 5:
        b, c, t, h, w = pred_rgb.shape
        pred_2d = pred_rgb.permute(0, 2, 1, 3, 4).reshape(b * t, c, h, w)
        tgt_2d = target_rgb.permute(0, 2, 1, 3, 4).reshape(b * t, c, h, w)
    else:
        pred_2d, tgt_2d = pred_rgb, target_rgb

    l_white = daylight_clean_white_loss(pred_2d, tgt_2d)
    l_clutter = anti_clutter_excess_grad_loss(pred_2d, tgt_2d)

    if subtitle_mask is not None:
        m = subtitle_mask.float()
        l_sub_l1 = (torch.abs(pred_2d - tgt_2d) * m).sum() / (m.sum() + 1e-6)
        l_sub_grad = (torch.abs(sobel_grad_mag(pred_2d) - sobel_grad_mag(tgt_2d)) * m).sum() / (m.sum() + 1e-6)
        l_text = l_sub_l1 + l_sub_grad
    else:
        l_text = torch.zeros((), device=pred_2d.device, dtype=pred_2d.dtype)

    total = l_vel + lambda_white * l_white + lambda_clutter * l_clutter + lambda_text * l_text
    return {
        "loss_total": total,
        "loss_vel": l_vel.detach(),
        "loss_white": l_white.detach(),
        "loss_clutter": l_clutter.detach(),
        "loss_text": l_text.detach(),
    }


def main() -> None:
    ap = argparse.ArgumentParser(description="Stage-1 Visual DiT LoRA (r=128) Reference Config Check")
    ap.add_argument("--data-dir", type=Path, default=Path("./datasets/paired_video_cache"))
    ap.add_argument("--lora-rank", type=int, default=128)
    ap.add_argument("--cfg-scale", type=float, default=1.0)
    args = ap.parse_args()
    print(f"Reference visual trainer ready: data_dir={args.data_dir}, rank={args.lora_rank}, cfg={args.cfg_scale}")


if __name__ == "__main__":
    main()
