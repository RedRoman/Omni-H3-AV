"""Dual-route 32 kHz audio restoration, Band-Split GridNet, and tonal-notch Music Guard."""
from __future__ import annotations

from omni_h3_av.audio.dual_route import DualRouteGateConfig, decide_audio_route, speech_post_master
from omni_h3_av.audio.metrics import compute_music_restoration_metrics, count_5ms_pops, envelope_corr_50ms
from omni_h3_av.audio.music_guard import (
    adaptive_music_guard,
    broadband_depop_twoscale,
    measure_harmonic_fraction,
    min_stats_noise_psd,
    music_gentle_wiener,
    music_tonal_valley_wiener,
    norm_loudness_safe,
)

__all__ = [
    "DualRouteGateConfig",
    "decide_audio_route",
    "speech_post_master",
    "adaptive_music_guard",
    "broadband_depop_twoscale",
    "measure_harmonic_fraction",
    "min_stats_noise_psd",
    "music_gentle_wiener",
    "music_tonal_valley_wiener",
    "norm_loudness_safe",
    "envelope_corr_50ms",
    "count_5ms_pops",
    "compute_music_restoration_metrics",
    "BandSplitGridNet",
]


def __getattr__(name: str):
    if name == "BandSplitGridNet":
        from omni_h3_av.audio import bs_gridnet
        return bs_gridnet.BandSplitGridNet
    raise AttributeError(f"module {__name__!r} has no attribute {name!r}")
