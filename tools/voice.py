"""Speaks every line of the game with VieNeu-TTS and packs them into audio/voice.mp3 + js/voice.js.

uv venv env --python 3.11 && uv pip install --python env/bin/python vieneu==3.9.1
OMP_NUM_THREADS=4 env/bin/python tools/voice.py        (needs ffmpeg; downloads the model, about 0.6 GB, once)
"""
import json, subprocess, sys, tempfile
from pathlib import Path
import numpy as np, soundfile as sf
from vieneu import Vieneu

VOICE, TAKES, SR = "Trúc Ly", 4, 48000
TENS = ["Mười", "Hai mươi", "Ba mươi", "Bốn mươi", "Năm mươi", "Sáu mươi", "Bảy mươi", "Tám mươi", "Chín mươi", "Một trăm", "Một trăm mười", "Một trăm hai mươi", "Một trăm ba mươi"]
# what the game asks for -> what is read out
LINES = {t: t for t in ["Vèo!", "Quẩy!", "Nhảy!", "Cúi xuống!", "Sẵn sàng bay!", "Tuyết lở! Né vệt đỏ!", "Thoát rồi!", "Về đích rồi! Giỏi quá!", "Đứng im!", "Đến lượt bạn!",
    "Hai tay lên", "Dang tay", "Cối xay trái", "Cối xay phải", "Chéo trái", "Chéo phải", "Tay trái lên", "Tay phải lên", "Ngồi dang tay"]}
LINES |= {"Một": "Một!", "Hai": "Hai!", "Ba": "Ba!"} | {f"{(i + 1) * 10} động tác liền!": f"{w} động tác liền!" for i, w in enumerate(TENS)}

def trim(a):  # cut the silence around the words, soften both ends, bring the speech to one level
    a = np.asarray(a, np.float32).reshape(-1); n = 480; r = np.sqrt([np.mean(a[i:i + n] ** 2) for i in range(0, len(a) - n, n)]); loud = np.flatnonzero(r > r.max() * 0.03)
    a = a[max(0, loud[0] * n - 960):(loud[-1] + 1) * n + 2400].copy(); a[:240] *= np.linspace(0, 1, 240); a[-1200:] *= np.linspace(1, 0, 1200)
    a *= 0.13 / np.sqrt(np.mean(a[np.abs(a) > 0.01] ** 2)); return np.tanh(a * 1.1) / 1.1 * min(1, 0.89 / np.abs(a).max())

tts, out, clips, at = Vieneu(), [], {}, 0.0
for key, text in LINES.items():
    takes = [trim(tts.infer(text, voice=VOICE)) for _ in range(TAKES)]; d = [len(t) / SR for t in takes]
    best = takes[int(np.argmin(np.abs(np.array(d) - np.median(d) + 1e-3)))]  # the usual length: a slip of the model is longer or shorter
    print(f"{key:28} {len(best) / SR:.2f}s  takes {' '.join(f'{x:.2f}' for x in sorted(d))}", flush=True)
    clips[key] = [round(at, 3), round(len(best) / SR, 3)]; pad = np.zeros(int(0.12 * SR), np.float32); out += [best, pad]; at += (len(best) + len(pad)) / SR
root = Path(__file__).resolve().parent.parent
with tempfile.TemporaryDirectory() as d:
    sf.write(f"{d}/v.wav", np.concatenate(out), SR)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f"{d}/v.wav", "-ac", "1", "-b:a", "72k", str(root / "audio/voice.mp3")], check=True)
rows = ",\n".join(f"  {json.dumps(k, ensure_ascii=False)}: {v}" for k, v in clips.items())
(root / "js/voice.js").write_text(f"// Made by tools/voice.py with VieNeu-TTS v3 Turbo (Apache-2.0), voice {VOICE}. Text: [start, length] in seconds inside audio/voice.mp3.\nexport const CLIPS = {{\n{rows},\n}};\n")
