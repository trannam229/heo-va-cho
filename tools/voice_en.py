"""Speaks every English line of the game with Kokoro-82M v0.19 (Apache-2.0) and packs them into audio/voice-en.mp3 + js/voice-en.js.
VieNeu, which speaks the Vietnamese lines (tools/voice.py), cannot be understood in English.

Needs node, ffmpeg, numpy, soundfile, onnxruntime, piper_phonemize, and the model folder kokoro-en-v0_19 of the sherpa-onnx project:
KOKORO=path/to/kokoro-en-v0_19 python tools/voice_en.py        (about a minute)
"""
import json, os, subprocess, tempfile
from pathlib import Path
import numpy as np, onnxruntime as ort, soundfile as sf
from piper_phonemize import phonemize_espeak

ROOT, MODEL = Path(__file__).resolve().parent.parent, Path(os.environ["KOKORO"])
VOICES = "af af_bella af_nicole af_sarah af_sky am_adam am_michael bf_emma bf_isabella bm_george bm_lewis".split()
VOICE, SPEED, SR = "af_bella", 1.12, 24000
READ = {"Whoosh!": "Woosh!", "Phew!": "Few!", "Snow all gone!": "Snow, all gone!", "Rock smashes scissors!": "Rock, smashes, scissors!", "Two": "Two!"}  # what is read out where the spelling misleads the voice

ids = {l.rsplit(" ", 1)[0] or " ": int(l.rsplit(" ", 1)[1]) for l in (MODEL / "tokens.txt").read_text("utf8").split("\n") if l}
opts = ort.SessionOptions(); opts.intra_op_num_threads = 4
model = ort.InferenceSession(str(MODEL / "model.onnx"), opts, providers=["CPUExecutionProvider"])
style = np.fromfile(MODEL / "voices.bin", np.float32).reshape(len(VOICES), -1, 1, 256)[VOICES.index(VOICE)]

def speak(text):
    p = " ".join("".join(s) for s in phonemize_espeak(text, "en-us", str(MODEL / "espeak-ng-data"))).replace("ʲ", "j").replace("r", "ɹ").replace("x", "k").replace("ɬ", "l")
    k = [ids[c] for c in p if c in ids]
    return model.run(None, {"tokens": np.array([[0, *k, 0]], np.int64), "style": style[len(k)], "speed": np.array([SPEED], np.float32)})[0].reshape(-1)

def trim(a):  # as in voice.py: cut the silence around the words, soften both ends, bring the speech to one level
    n = SR // 100; r = np.sqrt([np.mean(a[i:i + n] ** 2) for i in range(0, len(a) - n, n)]); loud = np.flatnonzero(r > r.max() * 0.03)
    a = a[max(0, loud[0] * n - SR // 50):(loud[-1] + 1) * n + SR // 20].copy(); f = SR // 200; a[:f] *= np.linspace(0, 1, f); a[-5 * f:] *= np.linspace(1, 0, 5 * f)
    a *= 0.13 / np.sqrt(np.mean(a[np.abs(a) > 0.01] ** 2)); return np.tanh(a * 1.1) / 1.1 * min(1, 0.89 / np.abs(a).max())

lines = dict.fromkeys(json.loads(subprocess.check_output(["node", str(ROOT / "tools/spoken.mjs")])).values()); clips, out, at = {}, [], 0.0
for text in lines:
    a = trim(speak(READ.get(text, text.replace("…", "!")))); clips[text] = [round(at, 3), round(len(a) / SR, 3)]; pad = np.zeros(int(0.12 * SR), np.float32); out += [a, pad]; at += (len(a) + len(pad)) / SR
with tempfile.TemporaryDirectory() as d:
    sf.write(f"{d}/v.wav", np.concatenate(out), SR)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", f"{d}/v.wav", "-ac", "1", "-b:a", "64k", str(ROOT / "audio/voice-en.mp3")], check=True)
rows = ",\n".join(f"  {json.dumps(k, ensure_ascii=False)}: {v}" for k, v in clips.items())
(ROOT / "js/voice-en.js").write_text(f"// Made by tools/voice_en.py with Kokoro-82M v0.19 (Apache-2.0), voice {VOICE}. Text: [start, length] in seconds inside audio/voice-en.mp3.\nexport const CLIPS = {{\n{rows},\n}};\n")
print(len(clips), "lines,", round(at, 1), "s")
