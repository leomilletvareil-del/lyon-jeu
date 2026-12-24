#!/bin/bash
# Outils nécessaires à une étape de la ferme du son. torch 2.8 : voxcpm 2.0.3 emploie torch.jit.script, retiré des versions récentes.
set -x; E="$1"; [ "$E" = rien ] && exit 0; pip install -q uv; P="uv pip install --system -q"
sudo apt-get install -y -qq espeak-ng >/dev/null 2>&1 || { sudo apt-get update -qq; sudo apt-get install -y -qq espeak-ng >/dev/null 2>&1; }
if [[ "$E" == *paquets* ]]; then which ffmpeg || sudo apt-get install -y -qq ffmpeg >/dev/null 2>&1; $P numpy soundfile librosa scipy pyloudnorm praat-parselmouth; exit 0; fi   # simple mise en paquets : pas de grand modèle
which ffmpeg || sudo apt-get install -y -qq ffmpeg >/dev/null 2>&1
$P torch==2.8.0 torchaudio==2.8.0 --index-url https://download.pytorch.org/whl/cpu
$P numpy soundfile librosa scipy einops pyloudnorm huggingface_hub safetensors soxr
case "$E" in
  *bruits*) $P "transformers<5";;
  *musique*) $P diffusers==0.43.0 "transformers<5" accelerate torchsde "onnx-asr[cpu,hub]";;
  *vox*) $P "onnx-asr[cpu,hub]" praat-parselmouth distillmos pydantic tqdm "transformers<5" sentencepiece; $P --no-deps voxcpm==2.0.3;;
  *qwen*) $P "onnx-asr[cpu,hub]" praat-parselmouth distillmos transformers==4.57.3 accelerate==1.12.0 onnxruntime sox; $P --no-deps qwen-tts==0.1.1; sudo apt-get install -y -qq sox >/dev/null 2>&1;;
esac
python3 -c "import torch; print('torch', torch.__version__)"
