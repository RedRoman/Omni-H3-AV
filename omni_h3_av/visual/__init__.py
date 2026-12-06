"""Visual restoration modules and daylight/anti-clutter training losses."""
from __future__ import annotations

__all__ = [
    "SpatialTemporalResBlock",
    "BoundedVideoVAERefiner3D",
    "daylight_clean_white_loss",
    "anti_clutter_excess_grad_loss",
    "sobel_grad_mag",
]


def __getattr__(name: str):
    if name in ("SpatialTemporalResBlock", "BoundedVideoVAERefiner3D"):
        from omni_h3_av.visual import refiner3d
        return getattr(refiner3d, name)
    if name in ("daylight_clean_white_loss", "anti_clutter_excess_grad_loss", "sobel_grad_mag"):
        from omni_h3_av.visual import losses
        return getattr(losses, name)
    raise AttributeError(f"module {__name__!r} has no attribute {name!r}")
