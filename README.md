<div align="center">

# Omni-H3-AV: Scaling Universal Audio-Video Restoration to Infinite Horizons

**Zihao He** &nbsp;·&nbsp; **Songhua Liu**<sup>*</sup>

School of Artificial Intelligence, Shanghai Jiao Tong University  
`hzh813009547@gmail.com` &nbsp;·&nbsp; <sup>*</sup>Corresponding author: `liusonghua@sjtu.edu.cn`

[![arXiv](https://img.shields.io/badge/arXiv-2612.10365-B31B1B.svg)](https://arxiv.org/abs/2612.10365)
[![Project Page](https://img.shields.io/badge/Project%20Page-Interactive%20Demos-1B4F72.svg)](https://redroman.github.io/Omni-H3-AV/)
[![Hugging Face Weights](https://img.shields.io/badge/Hugging%20Face-Weights-D97706.svg)](https://huggingface.co/RedRoman/Omni-H3-AV)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Python 3.10+](https://img.shields.io/badge/Python-3.10%2B-3776AB.svg)](pyproject.toml)
[![CPU Unit Tests](https://img.shields.io/badge/CPU%20Unit%20Tests-Passing-1E644A.svg)](tests/test_omni_h3_av_cpu.py)

</div>

<p align="center">
  <img src="assets/teaser.jpg" width="100%" alt="Omni-H3-AV Panoramic Omni-Domain Audio-Video Restoration Teaser"/>
</p>

## Overview

Unified audio-video restoration faces conflicting failure modes: modern multi-degradation footage suffers blurred typography and over-warmed whites, whereas century-old archival cinema suffers chunk-boundary color flashes and speech enhancers that erase musical accompaniment. Naive unification breaks because text classifier-free guidance drifts chromatically, long bidirectional attention exhausts accelerator memory, and unconstrained acoustic denoising treats violin or singing as structured noise.

**Omni-H3-AV** builds on **Open-H3** with decoupled visual and acoustic trajectories and training-free long-horizon conditioning:

- **Daylight-Neutral Visual Trajectory + Optional Bounded 3D Refiner**: A rank-128 visual Flow-Matching LoRA (`CFG = 1.0`, `28` steps) trained with pixel-space white-balance ($\mathcal{L}_{\mathrm{white}}$), anti-clutter hinge ($\mathcal{L}_{\mathrm{clutter}}$), and bilingual CJK/Latin stroke ($\mathcal{L}_{\mathrm{text}}$) guards pairs with an optional `0.47M`-parameter zero-initialized 3D post-refiner (`|ΔI| ≤ 0.25`, `α = 0.35`).
- **Dual-Route 32 kHz Audio Restoration & Tonal-Notch Music Guard**: A 24-band `24.7M` Band-Split GridNet front-end and partial-noise Audio DiT (`σ_start ∈ [0.40, 0.75]`) sit behind a semantically vetoed physical gate (`ρ_env, r_rms ≥ 0.45`, `SIG_s1 ≥ 2.20`, frozen AudioSet AST music veto) that preserves violin harmonics and singing without passthrough-only degradation.
- **Training-Free $3\times 17$ PhaseLock-NativeMask Streaming**: Aligning chunk stride (`51` frames = $3 \times 17$) to Open-H3's 3D VAE temporal block period pairs zero encoder phase shift with progressive per-row AdaLN denoise masks ($m_t = [0^5, 0.35, 0.70, 1^{15}]$), shared overlap noise, interior 5-frame feathering, flicker-immune 7-frame median cut detection, and compact `ShotMemoryBank` chroma anchoring—sustaining flat $O(1)$ accelerator memory (`54.99 GB` across `180 s` / `5,400` frames).

---

## Architecture

### End-to-End Unified Pipeline
<p align="center">
  <img src="assets/overview_architecture.png" width="98%" alt="Omni-H3-AV End-to-End Architecture Overview"/>
</p>

### Visual Pixel Guards & Dual-Route Acoustic Mechanisms
<p align="center">
  <img src="assets/av_mechanisms.png" width="98%" alt="Visual Pixel Guards, Bounded 3D Refiner, and Dual-Route Audio Mechanisms"/>
</p>

### Training-Free $3\times 17$ PhaseLock-NativeMask & $O(1)$ Streaming
<p align="center">
  <img src="assets/phaselock_mechanism.png" width="76%" alt="Training-Free PhaseLock-NativeMask Mechanism"/>
</p>

---

## Main Quantitative Highlights

Raw machine-readable summaries are stored in [`benchmarks/results/`](benchmarks/results/).

### 1. Real-World Multi-Degradation VSR & Paired OmniVRBench

| Benchmark Suite | Key Metrics | Input LQ | PromptIR | SeedVR2-3B | InfVSR | OmniVR (22B) | **Omni-H3-AV (S1 / Def.)** |
|---|---|---:|---:|---:|---:|---:|---:|
| **Normal-VSR-64 (8 Regimes)** | PSNR (dB) ↑ / LPIPS ↓ | 26.79 / 0.3398 | 27.80 / 0.2650 | 25.24 / 0.2142 | 24.89 / 0.2034 | — | **28.21 / 0.1105** |
| **OmniVRBench Holdout-57 (Vis.)** | LPIPS ↓ / MUSIQ ↑ / White ↓ | 0.7279 / 36.41 / 0.0254 | — | — | — | 0.3705 / 63.06 / 0.0634 | **0.3685 / 68.66 / 0.0388** |
| **OmniVRBench Full-71 (Aud.)** | OVRL ↑ / SI-SDR (dB) ↑ / STOI ↑ | — | — | — | — | 2.565 / -13.64 / 0.682 | **2.778 / +1.07 / 0.705** |

### 2. Archival Sound Films (`6,513` Frames, 1894--1937)

| Method | CLIP-IQA ↑ | Seam $\Delta C_b C_r$ ↓ | Drift ↓ | Speech-4 OVRL ↑ | Music-3 Env. ↑ | Music Pops ↓ |
|---|---:|---:|---:|---:|---:|---:|
| Input LQ | 0.3196 | 1.000× | 0.0002 | 1.858 | 1.000 | 10.7 |
| DeepFilterNet3 (Audio) | — | — | — | 2.720 | 0.162 | 20.3 |
| VoiceFixer (Audio) | — | — | — | 2.728 | 0.089 | 11.7 |
| SeedVR2 + DDColor | 0.2854 | 0.963× | 0.0201 | — | — | — |
| OmniVR (22B) | 0.3309 | 11.813× | 0.0108 | 2.197 | 0.654 | 43.3 |
| **Omni-H3-AV (Ours)** | **0.5667** | **0.867×** | **0.0059** | **2.904** | **0.960** | **1.0** |

---

## Installation & Quickstart

### 1. Clone & Install

```bash
git clone https://github.com/RedRoman/Omni-H3-AV.git
cd Omni-H3-AV
pip install -e .
```

### 2. Run Pure-CPU Unit Tests (Zero GPU Required)

```bash
python3 -m unittest discover -s tests -v
```

### 3. Run CPU Tools Out of the Box

```bash
# Plan 3x17 phase-locked chunks and progressive AdaLN masks for a 1,440-frame multi-shot film
omni-h3-av plan-phaselock --frames 1440 --cuts 336,672,960,1200

# Apply Two-Scale De-Popper + Harmonic-Preserving Adaptive Music Guard to a degraded WAV on CPU
omni-h3-av music-guard --input degraded_violin.wav --output restored_violin.wav

# Validate safetensors header framing and payload integrity
omni-h3-av verify-safetensors --weights-dir weights/
```

### 4. Interactive Project Page Preview

Open [`docs/index.html`](docs/index.html) locally via any static file server to explore interactive archival film split-sliders, 60-second long-horizon demos, synchronized modern AV A/B/C switchers, and the live 6-system 32 kHz audio spectrum lab:

```bash
python3 -m http.server 8000 --directory docs
```

---

## Repository Layout

```text
Omni-H3-AV/
├── omni_h3_av/          # Modular visual, PhaseLock streaming, and dual-route audio package
│   ├── visual/          # Bounded 3D VAE post-refiner + daylight/anti-clutter losses
│   ├── streaming/       # 3x17 PhaseLock planner, AdaLN ramp, median cut detector, ShotMemoryBank
│   ├── audio/           # Band-Split GridNet, Adaptive Music Guard, Dual-Route gate, speech master
│   └── cli.py           # CPU CLI entrypoint (`omni-h3-av`)
├── scripts/             # Clean long-video inference & reference training scripts
├── configs/             # Default inference & gate thresholds (`default.yaml`)
├── benchmarks/          # Quantitative evaluation ledgers (`benchmarks/results/*.json`)
├── weights/             # Checkpoint provenance & SHA-256 verification instructions
├── docs/                # GitHub Pages interactive project website & curated media demos
└── tests/               # Pure-CPU unittest suite (`tests/test_omni_h3_av_cpu.py`)
```

---

## Citation

```bibtex
@article{he2026omnih3av,
  title   = {Omni-H3-AV: Scaling Universal Audio-Video Restoration to Infinite Horizons},
  author  = {He, Zihao and Liu, Songhua},
  journal = {arXiv preprint arXiv:2612.10365},
  year    = {2026}
}
```

## License

Released under the [MIT License](LICENSE). Built upon the open-weight **Open-H3** foundation model.
