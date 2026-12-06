"""Pure-CPU verification suite for Omni-H3-AV core algorithms and repository hygiene."""
from __future__ import annotations

import ast
import json
import struct
import tempfile
import unittest
from pathlib import Path

import numpy as np

from omni_h3_av.audio.dual_route import DualRouteGateConfig, decide_audio_route, speech_post_master
from omni_h3_av.audio.metrics import count_5ms_pops, envelope_corr_50ms
from omni_h3_av.audio.music_guard import (
    SAMPLE_RATE,
    adaptive_music_guard,
    broadband_depop_twoscale,
    measure_harmonic_fraction,
)
from omni_h3_av.streaming.metrics import compute_seam_continuity_metrics
from omni_h3_av.streaming.phaselock import (
    PhaseLockConfig,
    ShotMemoryBank,
    build_progressive_adaln_mask,
    cosine_feather_overlap,
    detect_scene_cuts_median,
    plan_shot_windows,
)
from omni_h3_av.utils import inspect_safetensors_file

REPO_ROOT = Path(__file__).resolve().parents[1]


class TestPhaseLockStreaming(unittest.TestCase):
    def test_stride_phase_lock_invariant(self) -> None:
        cfg = PhaseLockConfig()
        self.assertEqual(cfg.stride_frames, 3 * cfg.clip_unit_frames)
        self.assertEqual(cfg.window_frames - cfg.stride_frames, cfg.overlap_frames)

        with self.assertRaises(ValueError):
            PhaseLockConfig(window_frames=73, stride_frames=48, overlap_frames=25)

    def test_progressive_adaln_mask_schedule(self) -> None:
        m_first = build_progressive_adaln_mask(22, is_continuation=False)
        self.assertTrue(np.allclose(m_first, 1.0))

        m_cont = build_progressive_adaln_mask(22, overlap_tokens=7, pin_tokens=5, ramp_tokens=2, is_continuation=True)
        self.assertTrue(np.allclose(m_cont[:5], 0.0))
        self.assertTrue(np.allclose(m_cont[5:7], np.array([0.35, 0.70], dtype=np.float32)))
        self.assertTrue(np.allclose(m_cont[7:], 1.0))

    def test_shot_window_planning_and_resets(self) -> None:
        wins = plan_shot_windows(total_frames=260, scene_cuts=[120])
        self.assertGreaterEqual(len(wins), 4)
        self.assertFalse(wins[0]["is_continuation"])
        self.assertTrue(wins[1]["is_continuation"])
        # Hard cut at frame 120 must reset continuation state cleanly
        cut_starts = [w for w in wins if w["start"] == 120]
        self.assertEqual(len(cut_starts), 1)
        self.assertFalse(cut_starts[0]["is_continuation"])
        self.assertEqual(cut_starts[0]["overlap_frames"], 0)

    def test_flicker_immune_median_scene_cut_detector(self) -> None:
        rng = np.random.default_rng(7)
        t_total, h, w = 160, 64, 96
        frames = np.zeros((t_total, h, w, 3), dtype=np.uint8)
        # Shot A: dark teal background with subtle grain
        frames[:85] = np.array([28, 42, 48], dtype=np.uint8)
        # Inject a 1-frame white flash at f=42 (must be ignored!)
        frames[42] = 250
        # Shot B: bright sunlit outdoor background after frame 85
        frames[85:] = np.array([210, 200, 185], dtype=np.uint8)
        noise = rng.integers(-3, 4, size=frames.shape, dtype=np.int16)
        frames = np.clip(frames.astype(np.int16) + noise, 0, 255).astype(np.uint8)

        cuts = detect_scene_cuts_median(frames, min_shot_len=24, med_window=7)
        self.assertEqual(len(cuts), 1)
        self.assertLessEqual(abs(cuts[0] - 85), 1)

    def test_shot_memory_bank_reentry_alignment(self) -> None:
        bank = ShotMemoryBank(match_thresh=0.18)
        h, w = 48, 64
        yy, xx = np.mgrid[0:h, 0:w].astype(np.float32)
        base_luma = 80.0 + 70.0 * np.sin(xx / 10.0) * np.cos(yy / 8.0)
        shot_a = np.clip(np.stack([base_luma, base_luma + 8.0, base_luma - 6.0], axis=-1), 0, 255).astype(np.uint8)
        bank.register_shot(0, shot_a)

        # Simulated drifted re-entry with warm tint shift
        reentry = np.clip(shot_a.astype(np.int16) + np.array([18, 8, -22], dtype=np.int16), 0, 255).astype(np.uint8)
        matched = bank.match_shot(reentry)
        self.assertEqual(matched, 0)
        aligned = bank.align_chroma(reentry, shot_id=0, strength=1.0)
        diff_before = np.mean(np.abs(reentry.mean(axis=(0, 1)) - shot_a.mean(axis=(0, 1))))
        diff_after = np.mean(np.abs(aligned.mean(axis=(0, 1)) - shot_a.mean(axis=(0, 1))))
        self.assertLess(diff_after, diff_before)

    def test_feather_overlap_and_continuity_metrics(self) -> None:
        a = np.zeros((5, 32, 32, 3), dtype=np.uint8)
        b = np.full((5, 32, 32, 3), 200, dtype=np.uint8)
        blend = cosine_feather_overlap(a, b, feather_frames=5)
        self.assertTrue(np.all(np.diff(blend[:, 0, 0, 0]) > 0))

        frames = np.full((120, 32, 32, 3), 128, dtype=np.uint8)
        metrics = compute_seam_continuity_metrics(frames, seam_frames=[51, 102], shot_ranges=[(0, 120)])
        self.assertAlmostEqual(metrics["abs_seam_df_255"], 0.0, places=4)


class TestAudioDualRouteAndMusicGuard(unittest.TestCase):
    def test_semantically_vetoed_dual_route_gate(self) -> None:
        cfg = DualRouteGateConfig()
        # Clean/noisy dialogue passes physics + no AST music veto
        route_sp, info_sp = decide_audio_route(0.82, 0.78, 3.10, p_speech_lq=0.72, p_music_lq=0.05, config=cfg)
        self.assertEqual(route_sp, "speech")
        self.assertFalse(info_sp["ast_veto"])

        # Tonal violin passes physical checks when S1 passes audio through, but AST vetoes it safely
        route_mu, info_mu = decide_audio_route(0.85, 0.80, 2.50, p_speech_lq=0.06, p_music_lq=0.68, config=cfg)
        self.assertEqual(route_mu, "music_guard")
        self.assertTrue(info_mu["ast_veto"])

        # Diffuse street ambience fails SIG_s1 >= 2.20 even without AST probabilities
        route_amb, info_amb = decide_audio_route(0.62, 0.65, 2.06, p_speech_lq=None, p_music_lq=None, config=cfg)
        self.assertEqual(route_amb, "music_guard")
        self.assertFalse(info_amb["phys_pass"])

    def test_depop_and_adaptive_music_guard_on_synthetic_violin(self) -> None:
        sr = SAMPLE_RATE
        dur = 2.0
        t = np.arange(int(sr * dur), dtype=np.float64) / sr
        env = 0.25 + 0.75 * np.sin(np.pi * t / dur) ** 2
        violin = env * (
            0.18 * np.sin(2 * np.pi * 440.0 * t)
            + 0.11 * np.sin(2 * np.pi * 880.0 * t)
            + 0.06 * np.sin(2 * np.pi * 1320.0 * t)
            + 0.03 * np.sin(2 * np.pi * 1760.0 * t)
        )
        rng = np.random.default_rng(123)
        hiss = 0.012 * rng.standard_normal(len(t))
        noisy = (violin + hiss).copy()

        # Inject 6 loud optical 2 ms pops
        for sec in (0.35, 0.60, 0.85, 1.15, 1.40, 1.70):
            idx = int(sec * sr)
            noisy[idx : idx + 64] += 0.65

        stereo_lq = np.stack([noisy, noisy], axis=0).astype(np.float32)
        pops_before = count_5ms_pops(noisy, sr=sr)
        depopped = broadband_depop_twoscale(stereo_lq, sr=sr)
        pops_after = count_5ms_pops(depopped.mean(0), sr=sr)
        self.assertGreater(pops_before, pops_after)

        restored, r_harm, alpha = adaptive_music_guard(stereo_lq, sr=sr)
        self.assertEqual(restored.shape, stereo_lq.shape)
        self.assertGreater(r_harm, 0.60)
        self.assertGreaterEqual(alpha, 0.0)
        self.assertLessEqual(alpha, 1.0)
        env_corr = envelope_corr_50ms(violin, restored.mean(0), sr=sr)
        self.assertGreater(env_corr, 0.94)

    def test_speech_post_master_envelope_fallback(self) -> None:
        sr = SAMPLE_RATE
        t = np.arange(int(1.5 * sr), dtype=np.float64) / sr
        s1 = (0.18 * np.sin(2 * np.pi * 220.0 * t) * (0.5 + 0.5 * np.sin(2 * np.pi * 2.0 * t))).astype(np.float32)
        # Simulate severe Stage-2 collapse (25x quieter)
        s2_collapsed = (s1 * 0.04).astype(np.float32)
        out, meta = speech_post_master(s1, s2_collapsed, sr=sr)
        self.assertEqual(len(out), len(s1))
        self.assertEqual(meta["w_fallback"], 1.0)


class TestRepositoryIntegrity(unittest.TestCase):
    def test_safetensors_validation_catches_truncation(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            valid_p = Path(tmp) / "valid.safetensors"
            payload = np.zeros((4,), dtype=np.float32).tobytes()
            hdr = json.dumps({"w": {"dtype": "F32", "shape": [4], "data_offsets": [0, len(payload)]}}).encode("utf-8")
            valid_p.write_bytes(struct.pack("<Q", len(hdr)) + hdr + payload)

            info = inspect_safetensors_file(valid_p)
            self.assertEqual(info["total_params"], 4)
            self.assertEqual(info["tensor_count"], 1)

            trunc_p = Path(tmp) / "truncated.safetensors"
            trunc_p.write_bytes(valid_p.read_bytes()[:-4])
            with self.assertRaises(ValueError):
                inspect_safetensors_file(trunc_p)

    def test_all_python_files_parse_cleanly(self) -> None:
        py_files = sorted(
            list((REPO_ROOT / "omni_h3_av").rglob("*.py"))
            + list((REPO_ROOT / "scripts").rglob("*.py"))
            + list((REPO_ROOT / "tests").rglob("*.py"))
        )
        self.assertGreaterEqual(len(py_files), 12)
        for fp in py_files:
            ast.parse(fp.read_text(encoding="utf-8"), filename=str(fp))

    def test_benchmark_jsons_valid(self) -> None:
        jsons = sorted((REPO_ROOT / "benchmarks" / "results").glob("*.json"))
        self.assertEqual(len(jsons), 4)
        for jp in jsons:
            data = json.loads(jp.read_text(encoding="utf-8"))
            self.assertIsInstance(data, dict)


if __name__ == "__main__":
    unittest.main()
