"""Command-line interface for Omni-H3-AV CPU DSP, PhaseLock planning, and weight verification."""
from __future__ import annotations

import argparse
import json
import sys
import wave
from math import gcd
from pathlib import Path

import numpy as np
from scipy.signal import resample_poly

from omni_h3_av.audio.metrics import compute_music_restoration_metrics
from omni_h3_av.audio.music_guard import SAMPLE_RATE, adaptive_music_guard
from omni_h3_av.streaming.phaselock import PhaseLockConfig, build_progressive_adaln_mask, plan_shot_windows
from omni_h3_av.utils import inspect_safetensors_file, sha256_file


def _read_wav_stereo_32k(path: Path) -> np.ndarray:
    """Read PCM16/PCM32 WAV using standard library `wave` and resample to 32 kHz stereo `[2, L]`."""
    with wave.open(str(path), "rb") as wf:
        sr = wf.getframerate()
        nch = wf.getnchannels()
        sampwidth = wf.getsampwidth()
        nframes = wf.getnframes()
        raw = wf.readframes(nframes)

    if sampwidth == 2:
        arr = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
    elif sampwidth == 4:
        arr = np.frombuffer(raw, dtype=np.int32).astype(np.float32) / 2147483648.0
    else:
        raise ValueError(f"Unsupported WAV sample width {sampwidth} bytes in {path}")

    arr = arr.reshape(-1, nch).T
    if arr.shape[0] == 1:
        arr = np.repeat(arr, 2, axis=0)
    elif arr.shape[0] > 2:
        arr = arr[:2]

    if sr != SAMPLE_RATE:
        g = gcd(sr, SAMPLE_RATE)
        up, down = SAMPLE_RATE // g, sr // g
        arr = np.stack([resample_poly(arr[c], up, down).astype(np.float32) for c in range(2)], axis=0)
    return arr


def _write_wav_pcm16(path: Path, wav_2l: np.ndarray, sr: int = SAMPLE_RATE) -> None:
    arr = np.asarray(wav_2l, dtype=np.float32)
    if arr.ndim == 1:
        arr = arr[None, :]
    pcm = np.clip(np.round(arr.T * 32767.0), -32768, 32767).astype("<i2")
    path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(pcm.shape[1])
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm.tobytes())


def _cmd_plan_phaselock(args: argparse.Namespace) -> int:
    cuts = [int(x) for x in args.cuts.split(",") if x.strip()] if args.cuts else []
    cfg = PhaseLockConfig(
        window_frames=args.window,
        stride_frames=args.stride,
        overlap_frames=args.window - args.stride,
    )
    windows = plan_shot_windows(args.frames, scene_cuts=cuts, config=cfg)
    mask = build_progressive_adaln_mask()
    print(
        json.dumps(
            {
                "config": {
                    "window_frames": cfg.window_frames,
                    "stride_frames": cfg.stride_frames,
                    "overlap_frames": cfg.overlap_frames,
                    "clip_unit_frames": cfg.clip_unit_frames,
                },
                "continuation_adaln_mask": [round(float(v), 2) for v in mask.tolist()],
                "num_chunks": len(windows),
                "windows": windows[:10],
                "truncated_preview": len(windows) > 10,
            },
            indent=2,
        )
    )
    return 0


def _cmd_music_guard(args: argparse.Namespace) -> int:
    lq = _read_wav_stereo_32k(args.input)
    out, r_harm, alpha = adaptive_music_guard(lq, sr=SAMPLE_RATE)
    _write_wav_pcm16(args.output, out, sr=SAMPLE_RATE)
    metrics = compute_music_restoration_metrics(out.mean(0), lq.mean(0), sr=SAMPLE_RATE)
    print(
        json.dumps(
            {
                "input": str(args.input),
                "output": str(args.output),
                "harmonic_fraction": round(r_harm, 4),
                "alpha_tonal": round(alpha, 3),
                **metrics,
            },
            indent=2,
        )
    )
    return 0


def _cmd_verify_safetensors(args: argparse.Namespace) -> int:
    weights_dir = Path(args.weights_dir)
    files = sorted(weights_dir.glob("*.safetensors"))
    if not files:
        print(json.dumps({"weights_dir": str(weights_dir), "found": 0, "status": "no_safetensors_present"}, indent=2))
        return 0
    results = []
    for fp in files:
        info = inspect_safetensors_file(fp)
        info["sha256"] = sha256_file(fp)
        info.pop("tensors", None)
        results.append(info)
    print(json.dumps({"weights_dir": str(weights_dir), "verified": results}, indent=2))
    return 0


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(prog="omni-h3-av", description="Omni-H3-AV CPU tools and checkpoint inspector")
    sub = parser.add_subparsers(dest="command", required=True)

    p_plan = sub.add_parser("plan-phaselock", help="Plan 3x17 phase-locked streaming chunk schedule")
    p_plan.add_argument("--frames", type=int, required=True, help="Total frames in video")
    p_plan.add_argument("--cuts", type=str, default="", help="Comma-separated scene cut frame indices")
    p_plan.add_argument("--window", type=int, default=73)
    p_plan.add_argument("--stride", type=int, default=51)
    p_plan.set_defaults(func=_cmd_plan_phaselock)

    p_mg = sub.add_parser("music-guard", help="Run 32 kHz Two-Scale De-Pop + Adaptive Music Guard (CPU)")
    p_mg.add_argument("--input", type=Path, required=True, help="Input WAV path")
    p_mg.add_argument("--output", type=Path, required=True, help="Output WAV path")
    p_mg.set_defaults(func=_cmd_music_guard)

    p_vs = sub.add_parser("verify-safetensors", help="Validate safetensors headers and byte payload integrity")
    p_vs.add_argument("--weights-dir", type=Path, default=Path("weights"))
    p_vs.set_defaults(func=_cmd_verify_safetensors)
    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    return int(args.func(args))


if __name__ == "__main__":
    sys.exit(main())
