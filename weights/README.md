# Omni-H3-AV Weights & Checkpoints

All trained adapter checkpoints and base foundation weights are distributed separately from source control to keep the repository lightweight.

## Official Trained Adapters (Hugging Face Hub)

Download all four official Omni-H3-AV checkpoints directly from **[`RedRoman/Omni-H3-AV`](https://huggingface.co/RedRoman/Omni-H3-AV)** (preserved in their exact original evaluated precision):

```bash
pip install -U huggingface_hub
hf download RedRoman/Omni-H3-AV --local-dir ./weights
```

| Artifact | Module | Params | Tensors | Dtype | Size | SHA-256 |
|---|---|---:|---:|---|---:|---|
| `omni_h3_av_visual_lora_r128.safetensors` | Stage-1 Visual DiT LoRA (`r=128`, `CFG=1.0`, `28` steps) | `596,377,600` | `400` | `F32` | `2.22 GiB` | `a41996bf58e7bc41c99a419967a7b44a3d085be64df5ebd16a14ea0caa09fdc8` |
| `omni_h3_av_vae_refiner_3d.safetensors` | Optional Stage-2 `BoundedVideoVAERefiner3D` (`\|ΔI\|≤0.25`, `α=0.35`) | `471,539` | `60` | `F32` | `1.80 MiB` | `02c4221f694586abb57965d123598ed103a33d1d8337dd827a0f77e1f0f067df` |
| `omni_h3_av_audio_bsgridnet.safetensors` | Stage-1 `BandSplitGridNet` (`24` bands, `32 kHz`, verbatim preset) | `24,679,242` | `472` | `F32` | `94.19 MiB` | `8a848e1010c6c458e3e56e415c6b78d5d644f4868d37958fd7f6ec8820a3db5a` |
| `omni_h3_av_audio_lora_r128.safetensors` | Stage-2 Audio DiT LoRA (`r=128`, `40 Hz`, `24` steps, `σ_start∈[0.40,0.75]`) | `596,377,600` | `400` | `BF16` | `1.11 GiB` | `2255447ddec04373e06eeafd79c051a72b10ca14a75a0af1ad5282aa8dfc697c` |

Training-free modules (`3×17` PhaseLock-NativeMask streaming engine, ShotMemoryBank, semantic-physical Dual-Route gate, and Tonal-Notch Music Guard) require zero additional checkpoint files.

## Base Foundation Dependencies (External, Not Redistributed)

- **Open-H3 Backbone**: Unmodified Video DiT, Audio DiT, `3D` Video VAE (`minimax_h3_video_vae_fp16.safetensors`), Audio VAE, and BigVGAN vocoder from [`MiniMaxAI/MiniMax-H3`](https://huggingface.co/MiniMaxAI/MiniMax-H3), placed under `./models/Open-H3/`.
- **Pre-Merged Base Refiner Slice (`open_regen_2k_refiner_rank384_bf16.safetensors`)**: Both `omni_h3_av_visual_lora_r128.safetensors` and `omni_h3_av_audio_lora_r128.safetensors` are trained atop Open-H3 with the rank-384 refiner slice (`ranks 0:384` of `Efficient-Large-Model/Open-H3-Regenerate-2K`, ComfyUI layout, SHA-256 `4bf30291343eef5e51ee867ba37dd31bce3133d1da1ace1a245a7130b88818c2`) merged into the base DiT weights.
- **AST Modality Classifier**: [`MIT/ast-finetuned-audioset-10-10-0.4593`](https://huggingface.co/MIT/ast-finetuned-audioset-10-10-0.4593) placed under `./models/ast-audioset/` for semantically vetoed dual-route audio gating.

## Integrity Verification

After placing downloaded `.safetensors` checkpoints inside `./weights/`, verify both SHA-256 digests and exact byte-length header framing:

```bash
python3 -m omni_h3_av.cli verify-safetensors --weights-dir weights/
```
