# Omni-H3-AV Weights & Checkpoints

All trained adapter checkpoints and base foundation weights are distributed separately from source control to keep the repository lightweight.

## Base Foundation Dependencies (External)

- **Open-H3 Backbone**: Unmodified Video DiT (`28`-step Flow-Matching), Audio DiT, `3D` Video VAE (`minimax_h3_video_vae_fp16.safetensors`), Audio VAE, and BigVGAN vocoder placed under `./models/Open-H3/`.
- **AST Modality Classifier**: `MIT/ast-finetuned-audioset-10-10-0.4593` placed under `./models/ast-audioset/` for semantically vetoed dual-route audio gating.

## Trained Omni-H3-AV Adapters (GitHub Releases `v1.0.0`)

| Artifact | Module | Params | Size | Purpose |
|---|---|---:|---:|---|
| `omni_h3_av_visual_lora_r128.safetensors` | Stage-1 Visual DiT LoRA | 596.4M | ~2.3 GB | Daylight-neutral visual restoration (fidelity-first default) |
| `omni_h3_av_vae_refiner_3d.safetensors` | `BoundedVideoVAERefiner3D` | 471,539 (`0.47M`) | 1.89 MB | Optional bounded 3D post-refiner (`|ΔI| ≤ 0.25`, `α = 0.35`) |
| `omni_h3_av_audio_bsgridnet.safetensors` | `BandSplitGridNet` | 24.7M | ~99 MB | 24-band 32 kHz complex-STFT speech front-end |
| `omni_h3_av_audio_lora_r128.safetensors` | Stage-2 Audio DiT LoRA | 596.4M | ~2.3 GB | Partial-noise 40 Hz audio flow refinement (`σ_start ∈ [0.40, 0.75]`) |

## Integrity Verification

After placing downloaded `.safetensors` checkpoints inside `./weights/`, verify both SHA-256 digests and exact byte-length header framing:

```bash
python3 -m omni_h3_av.cli verify-safetensors --weights-dir weights/
```
