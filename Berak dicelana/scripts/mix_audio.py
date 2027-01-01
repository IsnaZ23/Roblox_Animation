"""
Synthesize and mix all audio cues from script.json + roblox-reels BGM:
  - stomach_growl  (organic rumbling low-freq FM + resonant bubble modulation)
  - vine_boom      (classic sub-bass 808 drop + punch transient + hall tail)
  - cricket_chirp  (4.2 kHz dual-carrier pulsed night cricket chirps)
  - panic_running  (rapid multi-footstep clatter + desk bump + crowd whoosh)
  - comic pops/whooshes from roblox-reels skill assets
  - music bed (numbers-bgm.mp3) ducked under speech, dropped during cricket_chirp,
    mastered via ffmpeg loudnorm to -14 LUFS -> audio/mix.wav + audio/cues.md
"""
import json
import subprocess
import wave
from pathlib import Path
import numpy as np

SR = 48000
ROOT = Path(__file__).resolve().parent.parent
SKILL_AUDIO = ROOT.parent / ".agents" / "skills" / "roblox-reels" / "assets" / "audio"


def read_wav(path: Path, channels: int = 2) -> np.ndarray:
    with wave.open(str(path), "rb") as wf:
        ch = wf.getnchannels()
        assert wf.getsampwidth() == 2 and wf.getframerate() == SR
        raw = wf.readframes(wf.getnframes())
    arr = np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0
    if ch == 1:
        arr = arr[:, None]
    else:
        arr = arr.reshape(-1, ch)
    if channels == 1:
        return arr[:, 0]
    if arr.shape[1] == 1 and channels == 2:
        return np.repeat(arr, 2, axis=1)
    return arr[:, :2]


def write_wav_stereo(path: Path, samples: np.ndarray) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    clipped = np.clip(samples, -0.99, 0.99)
    pcm = (clipped * 32767.0).astype(np.int16)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())


def ensure_skill_wavs(audio_dir: Path):
    audio_dir.mkdir(parents=True, exist_ok=True)
    for name in ("numbers-bgm", "in-this-town-huss", "huss-huss-huss"):
        src = SKILL_AUDIO / f"{name}.mp3"
        dst = audio_dir / f"{name}.wav"
        if src.exists() and not dst.exists():
            subprocess.run(
                ["ffmpeg", "-y", "-v", "error", "-i", str(src), "-ac", "2", "-ar", str(SR), str(dst)],
                check=True,
            )


def sfx_stomach_growl(dur: float = 1.15, seed: int = 11) -> np.ndarray:
    rng = np.random.default_rng(seed)
    t = np.arange(int(dur * SR)) / SR
    # Bubbling gut rumble: low carrier (58->95->48 Hz) + irregular gurgle bursts
    f_base = 64 + 28 * np.sin(2 * np.pi * 2.6 * t) + 14 * np.sin(2 * np.pi * 7.3 * t)
    phase = 2 * np.pi * np.cumsum(f_base) / SR
    gurgle_mod = 0.55 + 0.45 * np.sin(2 * np.pi * 13.5 * t + np.sin(2 * np.pi * 3.1 * t) * 2.5)
    rumble = (np.sin(phase) + 0.55 * np.sin(phase * 1.98 + 0.4) + 0.3 * np.sin(phase * 3.1)) * gurgle_mod
    # Add wet bubble pops
    bubbles = np.zeros_like(t)
    for bt in np.linspace(0.08, dur - 0.14, 9):
        idx = int(bt * SR)
        blen = int(0.055 * SR)
        if idx + blen < len(t):
            bt_arr = np.arange(blen) / SR
            bf = rng.uniform(180, 420) * (1 + 0.8 * bt_arr / 0.055)
            benv = np.sin(np.pi * bt_arr / 0.055) ** 1.5
            bubbles[idx : idx + blen] += np.sin(2 * np.pi * np.cumsum(bf) / SR) * benv * 0.45
    env = np.minimum(1.0, t / 0.08) * np.minimum(1.0, (dur - t) / 0.16)
    out = (rumble * 0.55 + bubbles) * env
    return out / (np.max(np.abs(out)) + 1e-6) * 0.85


def sfx_vine_boom(dur: float = 1.05) -> np.ndarray:
    t = np.arange(int(dur * SR)) / SR
    # Iconic vine-boom style sub drop: 135 Hz -> 36 Hz pitch sweep + saturated punch + wide stereo tail
    f = 36 + 105 * np.exp(-t * 13.0)
    sub = np.sin(2 * np.pi * np.cumsum(f) / SR)
    harm = 0.45 * np.sin(2 * np.pi * np.cumsum(f * 2.0) / SR) * np.exp(-t * 7.0)
    click = np.sin(2 * np.pi * 520 * t) * np.exp(-t * 95.0) * 0.5
    env = np.minimum(1.0, t / 0.004) * np.exp(-t * 2.65)
    raw = np.tanh((sub + harm + click) * 1.9) * env
    # Stereo widening tail
    rng = np.random.default_rng(77)
    tail_l = rng.standard_normal(len(t)) * np.exp(-t * 4.5) * 0.08
    tail_r = rng.standard_normal(len(t)) * np.exp(-t * 4.5) * 0.08
    # Simple moving-average lowpass on noise tail
    k = 48
    tail_l = np.convolve(tail_l, np.ones(k) / k, mode="same")
    tail_r = np.convolve(tail_r, np.ones(k) / k, mode="same")
    st = np.stack([raw + tail_l, raw + tail_r], axis=1)
    return st / (np.max(np.abs(st)) + 1e-6) * 0.92


def sfx_cricket_chirp(dur: float = 0.62) -> np.ndarray:
    t = np.arange(int(dur * SR)) / SR
    carrier = np.sin(2 * np.pi * 4350 * t) + 0.35 * np.sin(2 * np.pi * 8700 * t)
    # Two classic chirp bursts, each with 4 rapid pulses
    env = np.zeros_like(t)
    for burst_t in (0.04, 0.33):
        for p in range(4):
            p0 = burst_t + p * 0.048
            mask = (t >= p0) & (t < p0 + 0.032)
            lt = (t[mask] - p0) / 0.032
            env[mask] = np.sin(np.pi * lt) ** 1.4
    out = carrier * env * 0.45
    return np.stack([out * 0.9, out * 1.0], axis=1)


def sfx_panic_running(dur: float = 2.6) -> np.ndarray:
    rng = np.random.default_rng(2026)
    n = int(dur * SR)
    out_l = np.zeros(n, dtype=np.float32)
    out_r = np.zeros(n, dtype=np.float32)
    # Rapid chaotic footsteps + chair scrape
    step_times = np.arange(0.02, dur - 0.12, 0.085) + rng.uniform(-0.02, 0.02, int(dur / 0.085))
    for i, st_t in enumerate(step_times):
        if st_t < 0 or st_t >= dur - 0.1:
            continue
        idx = int(st_t * SR)
        slen = int(0.08 * SR)
        tt = np.arange(slen) / SR
        f = rng.uniform(115, 210) * np.exp(-tt * 28)
        thud = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-tt * 32)
        scuff = rng.standard_normal(slen) * np.exp(-tt * 45) * 0.35
        sig = (thud + scuff) * (0.95 - 0.35 * (st_t / dur))
        pan = 0.3 + 0.65 * ((i % 3) / 2.0)
        e = min(n, idx + slen)
        out_l[idx:e] += sig[: e - idx] * (1.1 - pan * 0.5)
        out_r[idx:e] += sig[: e - idx] * (0.5 + pan * 0.6)
    st = np.stack([out_l, out_r], axis=1)
    return st / (np.max(np.abs(st)) + 1e-6) * 0.72


def sfx_pop() -> np.ndarray:
    t = np.arange(int(0.14 * SR)) / SR
    f = 880 * np.exp(-t * 10) + 360
    env = np.minimum(1.0, t / 0.003) * np.exp(-t / 0.045)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * env * 0.6


def sfx_plop() -> np.ndarray:
    # Wet comedic droplet plop for brown drop
    t = np.arange(int(0.18 * SR)) / SR
    f = 240 + 480 * (t / 0.18) ** 1.6
    env = np.minimum(1.0, t / 0.004) * np.exp(-t / 0.055)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * env * 0.75


def resolve_cue_time(spec: dict, lines_by_id: dict, words_by_line: dict) -> float:
    if "onLineWord" in spec:
        lid, widx = spec["onLineWord"]
        wlist = words_by_line.get(int(lid), [])
        widx = min(max(0, int(widx)), max(0, len(wlist) - 1))
        base = wlist[widx]["s"] if wlist else lines_by_id[int(lid)]["s"]
        return max(0.0, base + float(spec.get("offsetSec", 0.0)))
    if "afterLine" in spec:
        lid = int(spec["afterLine"])
        return max(0.0, lines_by_id[lid]["e"] + float(spec.get("offsetSec", 0.0)))
    if "beforeLine" in spec:
        lid = int(spec["beforeLine"])
        return max(0.0, lines_by_id[lid]["s"] + float(spec.get("offsetSec", 0.0)))
    return max(0.0, float(spec.get("offsetSec", 0.0)))


def main():
    cfg = json.loads((ROOT / "script.json").read_text(encoding="utf-8"))
    timeline = json.loads((ROOT / "story" / "voice" / "lines_meta.json").read_text(encoding="utf-8"))
    words = json.loads((ROOT / "story" / "voice" / "words.json").read_text(encoding="utf-8"))

    fps = int(timeline["fps"])
    total_frames = int(timeline["totalFrames"])
    n_samples = int(round((total_frames / fps) * SR))

    audio_dir = ROOT / "audio"
    ensure_skill_wavs(audio_dir)

    voice = read_wav(ROOT / "story" / "voice" / "voice_t.wav", channels=1)
    v = np.zeros(n_samples, dtype=np.float32)
    v[: min(n_samples, len(voice))] = voice[:n_samples]

    # Loop music bed cleanly across full duration
    bgm_path = audio_dir / "numbers-bgm.wav"
    m = np.zeros((n_samples, 2), dtype=np.float32)
    if bgm_path.exists():
        bgm = read_wav(bgm_path, channels=2)
        pos = 0
        while pos < n_samples:
            take = min(len(bgm), n_samples - pos)
            m[pos : pos + take] = bgm[:take]
            pos += take

    huss1 = read_wav(audio_dir / "in-this-town-huss.wav", channels=2) if (audio_dir / "in-this-town-huss.wav").exists() else None

    lines_by_id = {int(l["id"]): l for l in timeline["lines"]}
    words_by_line: dict[int, list[dict]] = {}
    for w in words:
        words_by_line.setdefault(int(w["line"]), []).append(w)

    sfx = np.zeros((n_samples, 2), dtype=np.float32)
    cues_log = []

    def put_sfx(name: str, t_sec: float, sig: np.ndarray, gain: float = 1.0):
        s = max(0, int(round(t_sec * SR)))
        if sig.ndim == 1:
            sig = np.stack([sig, sig], axis=1)
        e = min(n_samples, s + len(sig))
        if e > s:
            sfx[s:e] += sig[: e - s].astype(np.float32) * gain
        f_num = int(round(t_sec * fps))
        cues_log.append((f_num, t_sec, name))

    cues_cfg = cfg.get("audioCues", {})

    for i, c in enumerate(cues_cfg.get("stomach_growl", [])):
        ts = resolve_cue_time(c, lines_by_id, words_by_line)
        put_sfx(f"stomach_growl ({c.get('note', '')})", ts, sfx_stomach_growl(1.15, seed=11 + i), float(c.get("gain", 0.9)))

    for c in cues_cfg.get("vine_boom", []):
        ts = resolve_cue_time(c, lines_by_id, words_by_line)
        put_sfx(f"vine_boom ({c.get('note', '')})", ts, sfx_vine_boom(1.0), float(c.get("gain", 0.9)))

    cricket_windows = []
    for c in cues_cfg.get("cricket_chirp", []):
        ts = resolve_cue_time(c, lines_by_id, words_by_line)
        put_sfx(f"cricket_chirp ({c.get('note', '')})", ts, sfx_cricket_chirp(0.62), float(c.get("gain", 0.85)))
        cricket_windows.append((ts - 0.05, ts + 0.65))

    for c in cues_cfg.get("panic_running", []):
        ts = resolve_cue_time(c, lines_by_id, words_by_line)
        put_sfx(f"panic_running ({c.get('note', '')})", ts, sfx_panic_running(2.7), float(c.get("gain", 0.85)))

    # Subtle comic pops & droplet plops tied to visual stickers & brown drops
    if 2 in words_by_line:
        put_sfx("sticker pop BAU!!", words_by_line[2][2]["s"], sfx_pop(), 0.5)
    if 3 in words_by_line and len(words_by_line[3]) > 5:
        put_sfx("droplet plop 1", words_by_line[3][4]["s"], sfx_plop(), 0.65)
        put_sfx("droplet plop 2", words_by_line[3][6]["s"], sfx_plop(), 0.65)
    if 4 in words_by_line:
        put_sfx("sticker pop KOPI SUSU?!", words_by_line[4][2]["s"], sfx_pop(), 0.5)
    if huss1 is not None and 6 in words_by_line:
        put_sfx("whoosh pan to Siti", max(0.0, words_by_line[6][0]["s"] - 0.12), huss1, 0.45)
    if 9 in lines_by_id:
        put_sfx("splat plop standup", max(0.0, lines_by_id[9]["e"] - 0.12), sfx_plop(), 0.85)
    if 12 in words_by_line and len(words_by_line[12]) > 6:
        put_sfx("duck waddle pop SEBLAK LV.10", words_by_line[12][5]["s"], sfx_pop(), 0.55)

    # Smooth voice-activity ducking on BGM (-8 dB idle, -16 dB under speech)
    win = int(0.18 * SR)
    v_env = np.convolve((np.abs(v) > 0.018).astype(np.float32), np.ones(win) / win, mode="same")
    v_env = np.clip(v_env * 1.6, 0.0, 1.0)
    bgm_gain = 10.0 ** ((-8.5 - 7.5 * v_env) / 20.0)

    # Drop BGM during cricket_chirp comedic silence!
    for c0, c1 in cricket_windows:
        i0 = max(0, int(c0 * SR))
        i1 = min(n_samples, int(c1 * SR))
        bgm_gain[i0:i1] *= 0.05

    # Smooth 1.0s fade-out at end
    fade_n = min(n_samples, int(1.0 * SR))
    bgm_gain[-fade_n:] *= np.linspace(1.0, 0.0, fade_n, dtype=np.float32)

    mix = np.stack([v, v], axis=1) * 0.95 + m * bgm_gain[:, None] * 0.5 + sfx * 0.58
    raw_out = audio_dir / "mix_raw.wav"
    final_out = audio_dir / "mix.wav"
    write_wav_stereo(raw_out, mix)

    # Master to -14 LUFS per roblox-reels spec
    subprocess.run(
        [
            "ffmpeg",
            "-y",
            "-v",
            "error",
            "-i",
            str(raw_out),
            "-af",
            "loudnorm=I=-14:TP=-1.5:LRA=11",
            "-ar",
            str(SR),
            "-ac",
            "2",
            str(final_out),
        ],
        check=True,
    )

    cues_log.sort(key=lambda x: x[0])
    cues_md = ["frame   time     event", "------  -------  ---------------------------------------------"]
    for fn, ts, nm in cues_log:
        cues_md.append(f"{fn:5d}   {ts:6.2f}s  {nm}")
    (audio_dir / "cues.md").write_text("\n".join(cues_md) + "\n", encoding="utf-8")
    print("\n".join(cues_md))
    print(f"DONE audio mix -> {final_out} ({total_frames} frames)")


if __name__ == "__main__":
    main()
