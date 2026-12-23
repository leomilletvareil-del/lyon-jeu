#!/bin/bash
# Outils nécessaires à une étape de la ferme des voix.
set -x; E="$1"; pip install -q uv; P="uv pip install --system -q"
sudo apt-get install -y -qq espeak-ng ffmpeg >/dev/null 2>&1
$P torch torchaudio --index-url https://download.pytorch.org/whl/cpu
$P numpy soundfile librosa scipy einops "onnx-asr[cpu,hub]" praat-parselmouth pyloudnorm distillmos speechbrain huggingface_hub safetensors
case "$E" in
  *vox*) $P pydantic tqdm transformers sentencepiece; $P --no-deps voxcpm;;
  *qwen*) $P transformers==4.57.3 accelerate==1.12.0 onnxruntime sox; $P --no-deps qwen-tts; sudo apt-get install -y -qq sox >/dev/null 2>&1;;
  *zonos*) $P "git+https://github.com/huggingface/transformers" accelerate zyphra-textnorm;;
  *chatterbox*) $P chatterbox-tts --prerelease=allow;;
esac
python3 -c "import torch; print('torch', torch.__version__)"
