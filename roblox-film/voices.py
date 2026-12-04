"""Synthesize every script line with Piper, apply character voice FX, get word
timings with faster-whisper, and lay out the shot timeline -> build/timing.json.

usage: python3 voices.py <path-to-en_US-libritts_r-medium.onnx>
"""
import json, os, re, subprocess, sys, wave
import numpy as np
from piper import PiperVoice
from piper.config import SynthesisConfig

HERE = os.path.dirname(os.path.abspath(__file__))
FILM = os.environ.get("FILM", "")
BUILD = os.path.join(HERE, "build", FILM) if FILM else os.path.join(HERE, "build")
os.makedirs(os.path.join(BUILD, "vo"), exist_ok=True)
script = json.load(open(os.path.join(HERE, f"{FILM}-script.json" if FILM else "script.json")))
voice = None if "--timing-only" in sys.argv else PiperVoice.load(sys.argv[1])

LEAD, TAIL, MIN = 0.12, 0.30, 1.5


def read_wav(p):
    w = wave.open(p)
    return np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768, w.getframerate()


def trim(a, sr, thr=0.02):
    idx = np.where(np.abs(a) > thr)[0]
    if not len(idx):
        return a
    s, e = max(0, idx[0] - int(0.02 * sr)), min(len(a), idx[-1] + int(0.06 * sr))
    return a[s:e]


# 1) synthesize + FX (skipped with --timing-only, e.g. after import_vo.py dropped in recorded lines)
TIMING_ONLY = "--timing-only" in sys.argv
ONLY = [int(x) for x in os.environ.get("ONLY", "").split(",") if x]
for sh in ([] if TIMING_ONLY else [x for x in script["shots"] if not ONLY or x["id"] in ONLY]):
    v = script["voices"][sh["who"]]
    raw = os.path.join(BUILD, "vo", f"raw{sh['id']:02d}.wav")
    out = os.path.join(BUILD, "vo", f"l{sh['id']:02d}.wav")
    sids = v.get("sids", [v.get("sid")])
    layers = []
    for k, sid in enumerate(sids):  # several speakers = a crowd shouting together
        chunks = list(voice.synthesize(sh.get("say", sh["text"]), SynthesisConfig(speaker_id=sid, length_scale=v["len"] * sh.get("slow", 1) * (1 + 0.015 * (k % 3)), noise_scale=0.6)))
        layers.append(np.concatenate([np.zeros(int(0.012 * k * 22050))] + [c.audio_float_array for c in chunks]))
    n = max(len(l) for l in layers); a = sum(np.pad(l, (0, n - len(l))) for l in layers) / max(1, len(layers) ** 0.5)
    sr = 22050
    with wave.open(raw, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr)
        w.writeframes((np.clip(a, -1, 1) * 32767).astype(np.int16).tobytes())
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", raw, "-af", v["fx"] + sh.get("fx", "") + ",aresample=48000", "-ac", "1", out], check=True)
    b, sr2 = read_wav(out)
    b = trim(b, sr2)
    b = b / (np.abs(b).max() + 1e-9) * 0.89
    with wave.open(out, "wb") as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr2)
        w.writeframes((b * 32767).astype(np.int16).tobytes())

# 2) word timings
from faster_whisper import WhisperModel
wm = WhisperModel("small", device="cpu", compute_type="int8")


def env60(a, sr):
    hop = sr // 60
    e = np.array([np.sqrt((a[i:i + hop] ** 2).mean()) for i in range(0, len(a) - hop, hop)])
    e = e / (e.max() + 1e-9)
    return [round(float(x), 2) for x in e]


def words_of(text):
    return [w for w in re.split(r"\s+", text.strip()) if w]


t = 0.0
timeline = []
for sh in script["shots"]:
    p = os.path.join(BUILD, "vo", f"l{sh['id']:02d}.wav")
    a, sr = read_wav(p)
    dur = len(a) / sr
    a16 = a[::3]  # 48k -> 16k
    segs, _ = wm.transcribe(a16, language="en", word_timestamps=True, initial_prompt=sh["text"])
    ww = [x for s in segs for x in s.words]
    sw = words_of(sh["text"])
    if "at" in sh:  # hand-measured word onsets
        times = [(x, x + 0.18) for x in sh["at"]]
    elif len(ww) == len(sw):
        times = [(x.start, x.end) for x in ww]
    else:  # proportional fallback by letters
        lens = np.array([max(2, len(re.sub(r"\W", "", w))) for w in sw], float)
        edges = np.concatenate([[0], np.cumsum(lens)]) / lens.sum() * dur
        times = [(edges[i], edges[i + 1]) for i in range(len(sw))]
        print(f"shot {sh['id']}: whisper {len(ww)} words vs {len(sw)} -> proportional")
    lead = sh.get("lead", LEAD)
    shot_dur = sh["dur"] if "dur" in sh else max(sh.get("min", MIN), lead + dur + TAIL + sh.get("pad", 0))
    timeline.append({
        "id": sh["id"], "who": sh["who"], "text": sh["text"], "hl": sh.get("hl", []),
        "start": round(t, 3), "dur": round(shot_dur, 3),
        "vo_start": round(t + lead, 3), "vo_dur": round(dur, 3),
        "env": env60(a, sr),
        "words": [{"w": w, "s": round(t + lead + s, 3), "e": round(t + lead + e, 3)} for w, (s, e) in zip(sw, times)],
    })
    t += shot_dur

json.dump({"total": round(t, 3), "shots": timeline}, open(os.path.join(BUILD, "timing.json"), "w"), indent=1)
print("total", round(t, 2))
