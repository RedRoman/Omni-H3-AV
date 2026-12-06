"""Omni-H3-AV: Scaling Universal Audio-Video Restoration to Infinite Horizons."""
from __future__ import annotations

__version__ = "1.0.0"

from omni_h3_av.streaming.phaselock import (
    PhaseLockConfig,
    ShotMemoryBank,
    build_progressive_adaln_mask,
    cosine_feather_overlap,
    detect_scene_cuts_median,
    plan_shot_windows,
)
from omni_h3_av.audio.dual_route import DualRouteGateConfig, decide_audio_route, speech_post_master
from omni_h3_av.audio.music_guard import adaptive_music_guard, broadband_depop_twoscale
from omni_h3_av.utils import inspect_safetensors_file

__all__ = [
    "__version__",
    "PhaseLockConfig",
    "ShotMemoryBank",
    "plan_shot_windows",
    "build_progressive_adaln_mask",
    "detect_scene_cuts_median",
    "cosine_feather_overlap",
    "DualRouteGateConfig",
    "decide_audio_route",
    "speech_post_master",
    "adaptive_music_guard",
    "broadband_depop_twoscale",
    "inspect_safetensors_file",
]
