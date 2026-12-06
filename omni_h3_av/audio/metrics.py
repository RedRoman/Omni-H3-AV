"""32 kHz non-passthrough music fidelity, pop count, and spectral restoration metrics."""
from __future__ import annotations

import numpy as np
from scipy import signal


SAMPLE_RATE = 32000


def envelope_corr_50ms(a_1d: np.ndarray, b_1d: np.ndarray, sr: int = SAMPLE_RATE) -> float:
    """Compute Pearson correlation of 50 ms RMS envelopes between two 1D signals."""
    length = min(len(a_1d), len(b_1d))
    hop = int(round(0.05 * sr))
    n = length // hop
    if n < 4:
        return 1.0
    ea = np.sqrt(np.mean(a_1d[: n * hop].reshape(n, hop).astype(np.float64) ** 2, axis=1) + 1e-12)
    eb = np.sqrt(np.mean(b_1d[: n * hop].reshape(n, hop).astype(np.float64) ** 2, axis=1) + 1e-12)
    if np.std(ea) < 1e-9 or np.std(eb) < 1e-9:
        return 0.0
    return float(np.corrcoef(ea, eb)[0, 1])


def count_5ms_pops(m_1d: np.ndarray, sr: int = SAMPLE_RATE, thr: float = 2.4) -> int:
    """Count impulsive 5 ms energy spikes exceeding `thr` times local median neighborhood."""
    hop = int(round(0.005 * sr))
    n = len(m_1d) // hop
    if n < 6:
        return 0
    e5 = np.sqrt(np.mean(m_1d[: n * hop].reshape(n, hop).astype(np.float64) ** 2, axis=1) + 1e-12)
    cnt = 0
    for i in range(2, n - 2):
        nbr = 0.5 * (float(np.median(e5[i - 2 : i])) + float(np.median(e5[i + 1 : i + 3])))
        if e5[i] / (nbr + 1e-9) > thr:
            cnt += 1
    return cnt


def compute_music_restoration_metrics(wav_32k: np.ndarray, lq_32k: np.ndarray, sr: int = SAMPLE_RATE) -> dict[str, float]:
    """Compute non-passthrough sub-95 Hz hum attenuation, >4 kHz hiss reduction, pops, and env corr."""
    length = min(len(wav_32k), len(lq_32k))
    m = np.asarray(wav_32k[:length], dtype=np.float64)
    m_lq = np.asarray(lq_32k[:length], dtype=np.float64)

    env_corr = envelope_corr_50ms(m_lq, m, sr=sr)
    pops = count_5ms_pops(m, sr=sr)

    freqs = np.fft.rfftfreq(length, 1.0 / sr)
    spec_lq = np.abs(np.fft.rfft(m_lq)) ** 2
    spec_out = np.abs(np.fft.rfft(m)) ** 2
    mid_mask = (freqs >= 200.0) & (freqs <= 3500.0)
    hum_mask = (freqs >= 20.0) & (freqs < 95.0)
    lq_mid = float(spec_lq[mid_mask].sum() + 1e-12)
    out_mid = float(spec_out[mid_mask].sum() + 1e-12)
    hum_atten_db = float(10.0 * np.log10((spec_lq[hum_mask].sum() / lq_mid + 1e-12) / (spec_out[hum_mask].sum() / out_mid + 1e-12)))

    _, _, z_lq = signal.stft(m_lq / (np.sqrt(np.mean(m_lq ** 2)) + 1e-9), fs=sr, nperseg=1024, noverlap=768)
    _, _, z_out = signal.stft(m / (np.sqrt(np.mean(m ** 2)) + 1e-9), fs=sr, nperseg=1024, noverlap=768)
    f_stft = np.fft.rfftfreq(1024, 1.0 / sr)
    hi_m = f_stft >= 4000.0
    lo_mid_m = (f_stft >= 200.0) & (f_stft <= 3500.0)
    hi_lq = np.mean(np.abs(z_lq[hi_m]) ** 2, axis=0)
    hi_out = np.mean(np.abs(z_out[hi_m]) ** 2, axis=0)
    mid_lq = np.mean(np.abs(z_lq[lo_mid_m]) ** 2, axis=0)
    mid_out = np.mean(np.abs(z_out[lo_mid_m]) ** 2, axis=0)
    q_idx = mid_lq <= np.percentile(mid_lq, 20.0)
    act_idx = mid_lq >= np.percentile(mid_lq, 50.0)
    hiss_lq = float(np.mean(hi_lq[q_idx]) / (np.mean(mid_lq[act_idx]) + 1e-12))
    hiss_out = float(np.mean(hi_out[q_idx]) / (np.mean(mid_out[act_idx]) + 1e-12))
    hiss_atten_db = float(10.0 * np.log10((hiss_lq + 1e-12) / (hiss_out + 1e-12)))

    return {
        "env_corr_50ms": round(env_corr, 4),
        "pops_5ms": int(pops),
        "hum_atten_db": round(hum_atten_db, 2),
        "hiss_4k_atten_db": round(hiss_atten_db, 2),
    }
