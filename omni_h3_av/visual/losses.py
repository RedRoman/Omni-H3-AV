"""Pixel-space photometric neutrality, anti-clutter, and typography guards."""
from __future__ import annotations

try:
    import torch
    import torch.nn.functional as F
except ImportError as exc:  # pragma: no cover - optional runtime dependency
    raise ImportError("PyTorch is required to evaluate visual training losses.") from exc


def sobel_grad_mag(img: torch.Tensor) -> torch.Tensor:
    """Compute per-pixel Sobel gradient magnitude averaged across RGB channels for `[B, C, H, W]`."""
    kx = torch.tensor([[-1.0, 0.0, 1.0], [-2.0, 0.0, 2.0], [-1.0, 0.0, 1.0]], device=img.device, dtype=img.dtype)
    ky = kx.t()
    c = img.shape[1]
    wx = kx.view(1, 1, 3, 3).expand(c, 1, 3, 3)
    wy = ky.view(1, 1, 3, 3).expand(c, 1, 3, 3)
    gx = F.conv2d(img, wx, padding=1, groups=c)
    gy = F.conv2d(img, wy, padding=1, groups=c)
    return torch.sqrt(gx * gx + gy * gy + 1e-8).mean(dim=1, keepdim=True)


def daylight_clean_white_loss(pred: torch.Tensor, target: torch.Tensor) -> torch.Tensor:
    """Neutral daylight white-balance guard eliminating warm sepia/amber cast on neutral bright surfaces."""
    yp = 0.299 * pred[:, 0:1] + 0.587 * pred[:, 1:2] + 0.114 * pred[:, 2:3]
    yt = 0.299 * target[:, 0:1] + 0.587 * target[:, 1:2] + 0.114 * target[:, 2:3]
    sat_t = target.max(dim=1, keepdim=True).values - target.min(dim=1, keepdim=True).values

    cb_p = -0.168736 * pred[:, 0:1] - 0.331264 * pred[:, 1:2] + 0.5 * pred[:, 2:3]
    cr_p = 0.5 * pred[:, 0:1] - 0.418688 * pred[:, 1:2] - 0.081312 * pred[:, 2:3]
    cb_t = -0.168736 * target[:, 0:1] - 0.331264 * target[:, 1:2] + 0.5 * target[:, 2:3]

    mask_w = ((yt > 0.48) & (sat_t < 0.085)).float()
    cnt = mask_w.sum()
    if float(cnt.item()) >= 32.0:
        l_neut = ((cb_p.abs() + cr_p.abs() + 2.0 * F.relu(-cb_p) + 1.5 * F.relu(cr_p)) * mask_w).sum() / (
            cnt + 1e-6
        )
        l_bright = (F.relu(yt - yp) * mask_w).sum() / (cnt + 1e-6)
        l_white = l_neut + 0.70 * l_bright
    else:
        l_white = torch.zeros((), device=pred.device, dtype=pred.dtype)

    l_blue_guard = F.relu(cb_t.mean(dim=(1, 2, 3)) - cb_p.mean(dim=(1, 2, 3)) - 0.008).mean()
    return l_white + 0.85 * l_blue_guard


def anti_clutter_excess_grad_loss(pred: torch.Tensor, target: torch.Tensor, slack: float = 0.015) -> torch.Tensor:
    """One-sided excess-gradient hinge penalizing synthetic clutter on smooth skin and flat backgrounds."""
    gp = sobel_grad_mag(pred)
    gt = sobel_grad_mag(target).detach()
    w_smooth = 1.0 + 2.5 * (gt < 0.04).float()
    return (F.relu(gp - gt - float(slack)) * w_smooth).mean()
