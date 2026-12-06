"""Semantically vetoed physical dual-route speech/music gate and speech post-master."""
from __future__ import annotations

from dataclasses import dataclass

import numpy as np
from scipy import signal

from omni_h3_av.audio.metrics import envelope_corr_50ms


SAMPLE_RATE = 32000

# Official AudioSet ontology indices in MIT/ast-finetuned-audioset-10-10-0.4593
AST_SPEECH_IDS: tuple[int, ...] = (0, 1, 2, 3, 4, 5)
AST_MUSIC_IDS: tuple[int, ...] = (137, 138, 27, 28, 32, 33, 34, 35, 36)


@dataclass(frozen=True)
class DualRouteGateConfig:
    """Frozen thresholds for physical-semantic speech vs. Music Guard routing (Sec. 3.3)."""

    rho_env_min: float = 0.45
    rms_ratio_min: float = 0.45
    sig_s1_min: float = 2.20
    ast_music_veto_prob: float = 0.20
    ast_speech_share_min: float = 0.40


def decide_audio_route(
    rho_env: float,
    rms_ratio: float,
    sig_s1: float,
    p_speech_lq: float | None = None,
    p_music_lq: float | None = None,
    config: DualRouteGateConfig | None = None,
) -> tuple[str, dict[str, float | bool]]:
    """Classify an audio chunk/clip into `'speech'` or `'music_guard'`.

    A clip enters the speech branch iff all three physical consistency signals hold
    (`rho_env >= 0.45`, `rms_ratio >= 0.45`, `sig_s1 >= 2.20`) AND the AST music veto
    does not fire (`p_music >= 0.20 and p_speech / (p_speech + p_music) < 0.40`).
    """
    cfg = config or DualRouteGateConfig()
    phys_pass = (
        float(rho_env) >= cfg.rho_env_min
        and float(rms_ratio) >= cfg.rms_ratio_min
        and float(sig_s1) >= cfg.sig_s1_min
    )

    ast_veto = False
    speech_share = 1.0
    if p_speech_lq is not None and p_music_lq is not None:
        denom = float(p_speech_lq) + float(p_music_lq) + 1e-8
        speech_share = float(p_speech_lq) / denom
        ast_veto = float(p_music_lq) >= cfg.ast_music_veto_prob and speech_share < cfg.ast_speech_share_min

    route = "speech" if (phys_pass and not ast_veto) else "music_guard"
    return route, {
        "phys_pass": phys_pass,
        "ast_veto": ast_veto,
        "speech_share": round(speech_share, 4),
    }


def _exp_smooth_1d(x: np.ndarray, hop_s: float = 0.005, atk_s: float = 0.018, rel_s: float = 0.065) -> np.ndarray:
    a_atk = 1.0 - float(np.exp(-hop_s / max(atk_s, 1e-4)))
    a_rel = 1.0 - float(np.exp(-hop_s / max(rel_s, 1e-4)))
    y = np.empty_like(x, dtype=np.float64)
    cur = float(x[0])
    for i in range(len(x)):
        val = float(x[i])
        cur = cur + (a_atk if val > cur else a_rel) * (val - cur)
        y[i] = cur
    return y


def speech_post_master(
    s1_1d: np.ndarray,
    s2_1d: np.ndarray,
    sr: int = SAMPLE_RATE,
    use_env_fallback: bool = True,
) -> tuple[np.ndarray, dict[str, float]]:
    """Apply Stage-1 envelope fallback guard, 85 Hz HPF, and -15 dB S1-guided pause gate."""
    x1 = np.asarray(s1_1d, dtype=np.float64).ravel()
    x2 = np.asarray(s2_1d, dtype=np.float64).ravel()
    length = min(len(x1), len(x2))
    x1, x2 = x1[:length], x2[:length]
    if length < 512:
        return x2.astype(np.float32), {"w_fallback": 0.0, "env_corr_s1_s2": 1.0}

    win_s, hop_s = int(round(0.020 * sr)), int(round(0.005 * sr))
    n_f = max(4, (length - win_s) // hop_s + 1)

    def _frame_db(sig: np.ndarray) -> np.ndarray:
        return np.array(
            [10.0 * np.log10(np.mean(sig[i * hop_s : i * hop_s + win_s] ** 2) + 1e-12) for i in range(n_f)],
            dtype=np.float64,
        )

    e1_raw, e2_raw = _frame_db(x1), _frame_db(x2)
    p90_s1, p90_s2 = float(np.percentile(e1_raw, 90)), float(np.percentile(e2_raw, 90))
    w_fb_loud = float(np.clip((p90_s1 - p90_s2 - 18.0) / 8.0, 0.0, 1.0))
    env_c = envelope_corr_50ms(x1, x2, sr=sr)
    w_fb_env = float(np.clip((0.55 - env_c) / 0.20, 0.0, 1.0)) if use_env_fallback else 0.0
    w_fb = max(w_fb_loud, w_fb_env)

    y = (1.0 - w_fb) * x2 + w_fb * x1 if w_fb > 0.0 else x2
    sos_hp = signal.butter(4, 85.0, btype="highpass", fs=sr, output="sos")
    y = signal.sosfiltfilt(sos_hp, y)

    e2_hp = _frame_db(y)
    act = np.maximum(
        np.clip((e1_raw - (p90_s1 - 24.0)) / 6.0, 0.0, 1.0),
        np.clip((e2_hp - (float(np.percentile(e2_hp, 90)) - 20.0)) / 6.0, 0.0, 1.0),
    )
    act_sm = _exp_smooth_1d(act, hop_s=0.005, atk_s=0.018, rel_s=0.065)
    xs = np.arange(n_f) * hop_s + win_s * 0.5
    act_samp = np.interp(np.arange(length), xs, act_sm)
    pause_gain = 0.1778 + (1.0 - 0.1778) * act_samp  # -15 dB gentle pause suppression
    y *= pause_gain

    peak = float(np.max(np.abs(y)))
    if peak > 0.90:
        y *= 0.90 / (peak + 1e-12)

    return y.astype(np.float32), {"w_fallback": round(w_fb, 4), "env_corr_s1_s2": round(env_c, 4)}
