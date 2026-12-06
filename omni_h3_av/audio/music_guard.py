"""Tonal-notch and harmonic-preserving Music / Ambience Guard (32 kHz CPU DSP pipeline)."""
from __future__ import annotations

import numpy as np
from scipy import signal
from scipy.ndimage import gaussian_filter1d, median_filter


SAMPLE_RATE = 32000


def norm_loudness_safe(wav_2l: np.ndarray, target_rms: float = 0.115, max_peak: float = 0.78) -> np.ndarray:
    """Apply conservative active-frame loudness normalization capped cleanly below clipping."""
    out = wav_2l.astype(np.float64).copy()
    mono = out.mean(axis=0)
    win = max(1, int(round(0.05 * SAMPLE_RATE)))
    n = len(mono) // win
    if n >= 4:
        rms_blocks = np.sqrt(np.mean(mono[: n * win].reshape(n, win) ** 2, axis=1) + 1e-12)
        active = rms_blocks[rms_blocks >= np.percentile(rms_blocks, 35.0)]
        ref_rms = float(np.sqrt(np.mean(active ** 2) + 1e-12)) if len(active) else float(np.sqrt(np.mean(mono ** 2) + 1e-12))
    else:
        ref_rms = float(np.sqrt(np.mean(mono ** 2) + 1e-12))
    if ref_rms > 1e-7:
        gain = min(target_rms / ref_rms, 8.0)
        out *= gain
    peak = float(np.max(np.abs(out)))
    if peak > max_peak:
        out *= max_peak / (peak + 1e-12)
    return out.astype(np.float32)


def broadband_depop_twoscale(wav_2l: np.ndarray, sr: int = SAMPLE_RATE) -> np.ndarray:
    """Two-scale 4 ms + 10 ms Gaussian-smoothed de-popper suppressing optical clicks and wax thumps."""
    y = wav_2l.astype(np.float64).copy()
    if y.ndim == 1:
        y = y[None, :]
    specs = (
        (0.004, 2.10, 1.18, 0.0015),
        (0.010, 2.25, 1.22, 0.0025),
    )
    for hop_s, thr, target_ratio, smooth_s in specs:
        hop = int(round(hop_s * sr))
        length = y.shape[-1]
        n = length // hop
        if n < 10:
            continue
        mono = y.mean(0)
        energy = np.sqrt(np.mean(mono[: n * hop].reshape(n, hop) ** 2, axis=1) + 1e-12)
        gain_f = np.ones(n, dtype=np.float64)
        for i in range(4, n - 4):
            nbr = float(np.median(np.concatenate([energy[i - 4 : i - 1], energy[i + 2 : i + 5]]))) + 1e-9
            if energy[i] / nbr > thr:
                gain_f[i] = min(1.0, (target_ratio * nbr) / (energy[i] + 1e-12))
        gain_f = np.minimum(gain_f, gaussian_filter1d(gain_f, sigma=0.8))
        xs = (np.arange(n) + 0.5) * hop
        gain_s = gaussian_filter1d(np.interp(np.arange(length), xs, gain_f), sigma=sr * smooth_s)
        y *= gain_s[None, :]
    return y.astype(np.float32)


def min_stats_noise_psd(mag2: np.ndarray, sr: int = SAMPLE_RATE, hop: int = 256) -> np.ndarray:
    """Estimate smooth non-stationary noise PSD using sliding 2.5 s 15th-percentile minimum statistics."""
    n_bins, n_frames = mag2.shape
    blk = max(16, int(round(0.625 * sr / hop)))
    centers = list(range(blk // 2, max(blk // 2 + 1, n_frames), blk))
    if not centers:
        p = np.percentile(mag2, 15.0, axis=1, keepdims=True)
        return np.repeat(p, n_frames, axis=1)
    win_half = max(blk * 2, 156)
    vals = np.stack(
        [np.percentile(mag2[:, max(0, c - win_half) : min(n_frames, c + win_half)], 15.0, axis=1) for c in centers],
        axis=1,
    )
    if len(centers) == 1:
        local_psd = np.repeat(vals, n_frames, axis=1)
    else:
        c_arr = np.asarray(centers, dtype=np.float64)
        t_arr = np.arange(n_frames, dtype=np.float64)
        local_psd = np.vstack([np.interp(t_arr, c_arr, vals[bi]) for bi in range(n_bins)])
    global_cap = np.percentile(mag2, 18.0, axis=1, keepdims=True)
    return median_filter(np.minimum(local_psd, global_cap), size=(5, 1))


def measure_harmonic_fraction(lq_2l: np.ndarray, sr: int = SAMPLE_RATE) -> float:
    """Measure persistent harmonic ridge energy fraction across 140--5500 Hz."""
    x_in = broadband_depop_twoscale(lq_2l, sr=sr)
    sos_hp = signal.butter(4, 95.0, btype="highpass", fs=sr, output="sos")
    win = np.hanning(2048).astype(np.float64)
    hop = 256
    mono_hp = signal.sosfiltfilt(sos_hp, x_in.mean(0).astype(np.float64))
    f_m, _, z_m = signal.stft(mono_hp, fs=sr, window=win, nperseg=2048, noverlap=2048 - hop, boundary="zeros")
    mag_m = np.abs(z_m) + 1e-12
    med_tm = median_filter(mag_m, size=(1, 5))
    mag_dcm = np.where((mag_m / (med_tm + 1e-12) > 3.2) & (f_m[:, None] > 400.0), med_tm * 1.30, mag_m)
    mag2_m = (mag_dcm ** 2) + 1e-12
    mag2_tm = median_filter(mag2_m, size=(1, 7))
    spec_medm = median_filter(mag2_tm, size=(15, 1)) + 1e-12
    band_m = (f_m >= 140.0) & (f_m <= 5500.0)
    h_mask_m = ((mag2_tm / spec_medm) > 3.5) & band_m[:, None]
    return float(np.sum(mag2_m[h_mask_m]) / (np.sum(mag2_m[band_m]) + 1e-12))


def _wiener_harmonic_filter(
    x_in: np.ndarray,
    sr: int,
    over_sub_lo: float,
    over_sub_hi: float,
    floor_lo: float,
    floor_hi: float,
    harm_floor: float,
    dd_beta: float,
    valley_weight: float,
    soft_saturate: bool,
) -> np.ndarray:
    """Shared harmonic-ridge Decision-Directed Wiener core for both gentle and valley Music Guard."""
    if x_in.ndim == 1:
        x_in = x_in[None, :]
    out = np.zeros_like(x_in, dtype=np.float32)

    # 28 Hz DC guard + optical sub-95 Hz rumble gate (triggers only when BW <= 5.5 kHz vintage footage)
    sos_dc = signal.butter(2, 28.0, btype="highpass", fs=sr, output="sos")
    spec_in = np.abs(np.fft.rfft(x_in.mean(0).astype(np.float64))) ** 2
    freqs_in = np.fft.rfftfreq(x_in.shape[-1], 1.0 / sr)
    cum = np.cumsum(spec_in) / (spec_in.sum() + 1e-12)
    bw_999 = float(freqs_in[np.searchsorted(cum, 0.9992)])
    is_vintage_narrow = bw_999 <= 5500.0
    sos_rumble = signal.butter(4, 95.0, btype="highpass", fs=sr, output="sos") if is_vintage_narrow else None
    lpf_hz = float(np.clip(bw_999 * 1.12, 4500.0, 14500.0))
    sos_lp = signal.butter(6, lpf_hz, btype="lowpass", fs=sr, output="sos")

    # Narrowband 50/60 Hz hum IIR notches (Q = 16)
    notches = [signal.iirnotch(freq_hz, Q=16.0, fs=sr) for freq_hz in (50.0, 60.0, 100.0, 120.0)]

    n_fft, hop = 2048, 256
    win = np.hanning(n_fft).astype(np.float64)

    for ch in range(x_in.shape[0]):
        x = signal.sosfiltfilt(sos_dc, x_in[ch].astype(np.float64))
        for b_n, a_n in notches:
            x = signal.filtfilt(b_n, a_n, x)
        if sos_rumble is not None:
            x = signal.sosfiltfilt(sos_rumble, x)

        f, _, z_stft = signal.stft(x, fs=sr, window=win, nperseg=n_fft, noverlap=n_fft - hop, boundary="zeros")
        mag = np.abs(z_stft) + 1e-12
        phase = z_stft / mag

        med_t = median_filter(mag, size=(1, 5))
        click_mask = (mag / (med_t + 1e-12) > 3.0) & (f[:, None] > 350.0)
        mag_dc = np.where(click_mask, med_t * 1.25, mag)
        mag2 = (mag_dc ** 2) + 1e-12

        mag2_t = median_filter(mag2, size=(1, 7))
        spec_med = median_filter(mag2_t, size=(15, 1)) + 1e-12
        h_conf = np.clip(((mag2_t / spec_med) - 3.2) / 3.5, 0.0, 1.0)
        h_conf = np.where(((f >= 140.0) & (f <= 5800.0))[:, None], h_conf, 0.0)

        noise_floor_psd = min_stats_noise_psd(mag2, sr=sr, hop=hop)
        if valley_weight > 0.0:
            valley_psd = np.percentile(median_filter(mag2, size=(13, 1)), 22.0, axis=1, keepdims=True)
            noise_floor_psd = np.maximum(noise_floor_psd, valley_weight * valley_psd)

        alpha_f = np.clip((f - 1800.0) / 1200.0, 0.0, 1.0)
        over_sub_f = (over_sub_lo + (over_sub_hi - over_sub_lo) * alpha_f)[:, None]
        noise_psd = noise_floor_psd * over_sub_f

        alpha_fl = np.clip((f - 1800.0) / 1400.0, 0.0, 1.0)
        g_floor_f = floor_lo + (floor_hi - floor_lo) * alpha_fl

        n_bins, n_frames = mag2.shape
        gain = np.ones((n_bins, n_frames), dtype=np.float64)
        prev_clean = mag2[:, 0].copy()
        for ti in range(n_frames):
            gamma = mag2[:, ti] / (noise_psd[:, ti] + 1e-12)
            xi_inst = np.maximum(gamma - 1.0, 0.0)
            xi = dd_beta * (prev_clean / (noise_psd[:, ti] + 1e-12)) + (1.0 - dd_beta) * xi_inst
            g_t = xi / (xi + 1.0)
            g_t = np.maximum(g_t, harm_floor * h_conf[:, ti])
            g_t = np.clip(g_t, g_floor_f, 1.0)
            gain[:, ti] = g_t
            prev_clean = (g_t ** 2) * mag2[:, ti]

        gain = signal.convolve2d(gain, np.array([[0.20, 0.60, 0.20]]), mode="same", boundary="symm")
        z_clean = (mag_dc * gain) * phase
        _, y = signal.istft(z_clean, fs=sr, window=win, nperseg=n_fft, noverlap=n_fft - hop, input_onesided=True)
        y = signal.sosfiltfilt(sos_lp, y[: len(x)])
        out[ch] = y.astype(np.float32)

    if soft_saturate:
        out = np.tanh(out * 1.12) / 1.12
    return norm_loudness_safe(out, target_rms=0.115, max_peak=0.78)


def music_gentle_wiener(lq_2l: np.ndarray, sr: int = SAMPLE_RATE) -> np.ndarray:
    """Gentle de-hiss branch tailored for diffuse ambience and multi-instrument tracks."""
    x_in = broadband_depop_twoscale(lq_2l, sr=sr)
    return _wiener_harmonic_filter(
        x_in, sr=sr, over_sub_lo=1.5, over_sub_hi=2.6, floor_lo=0.20, floor_hi=0.07,
        harm_floor=0.82, dd_beta=0.92, valley_weight=0.0, soft_saturate=False,
    )


def music_tonal_valley_wiener(lq_2l: np.ndarray, sr: int = SAMPLE_RATE) -> np.ndarray:
    """Inter-harmonic valley Wiener branch tailored for sustained violin/vocal recordings."""
    x_in = broadband_depop_twoscale(lq_2l, sr=sr)
    return _wiener_harmonic_filter(
        x_in, sr=sr, over_sub_lo=2.4, over_sub_hi=4.2, floor_lo=0.055, floor_hi=0.025,
        harm_floor=0.88, dd_beta=0.80, valley_weight=0.90, soft_saturate=True,
    )


def adaptive_music_guard(
    lq_2l: np.ndarray,
    sr: int = SAMPLE_RATE,
    r_lo: float = 0.68,
    r_hi: float = 0.80,
) -> tuple[np.ndarray, float, float]:
    """Adaptive harmonic-density Music Guard smoothly interpolating gentle and valley branches.

    Returns:
        `(restored_stereo_f32, harmonic_fraction, alpha_tonal)`
    """
    arr = np.asarray(lq_2l, dtype=np.float32)
    mono_in = arr.ndim == 1
    if mono_in:
        arr = arr[None, :]
    r_harm = measure_harmonic_fraction(arr, sr=sr)
    alpha_tonal = float(np.clip((r_harm - r_lo) / max(r_hi - r_lo, 1e-6), 0.0, 1.0))

    if alpha_tonal <= 1e-4:
        out = music_gentle_wiener(arr, sr=sr)
    elif alpha_tonal >= 1.0 - 1e-4:
        out = music_tonal_valley_wiener(arr, sr=sr)
    else:
        y_gentle = music_gentle_wiener(arr, sr=sr).astype(np.float64)
        y_tonal = music_tonal_valley_wiener(arr, sr=sr).astype(np.float64)
        out = ((1.0 - alpha_tonal) * y_gentle + alpha_tonal * y_tonal).astype(np.float32)

    if mono_in:
        return out[0], r_harm, alpha_tonal
    return out, r_harm, alpha_tonal
