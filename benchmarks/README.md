# Omni-H3-AV Benchmark Summaries

This directory stores machine-readable evaluation summaries corresponding directly to the paper tables in `Omni-H3-AV`:

- `vsr64_summary.json`: Multi-degradation 8-regime evaluation on **Normal-VSR-64** (`PSNR` / `LPIPS`, including the disjoint 5-source 40-clip split).
- `omnivrbench_summary.json`: Paired ground-truth **OmniVRBench** evaluation across **Dev-14**, frozen **Holdout-57**, and **Full-71** (`PSNR`, `LPIPS`, `CLIP-IQA`, `MUSIQ`, `White Error`, `OCR CER`, `DNSMOS`, `SI-SDR`, `STOI`).
- `archival_audio_6sys_summary.json`: Six-system 32 kHz archival soundtrack comparison across 7 real historical movies (1894--1937) and per-track spectrogram highlight metrics.
- `phaselock_ablation_summary.json`: Long-horizon `PhaseLock-NativeMask` vs. `Hard Cut`, `Pixel Blend`, `LatentFlow`, `Bin7`, `Continuum-39f`, and `ShotMem` (`6`-video controlled Color-GT, `4`-film x `3`-seed, and `180 s` constant-memory audits).
