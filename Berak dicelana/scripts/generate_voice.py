"""
Generate multi-character Indonesian dialogue from script.json.
Supports:
  1. Natural elementary-school kid vocal-tract modeling (`kidProfile`: two-stage formant scaling + F0 decoupling
     via asetrate + rubberband soft-detector + classroom early-reflection mic EQ) so Bagas, Riko, and Siti
     sound like real Indonesian elementary-school kids ("anak SD") rather than stiff adult AI newsreaders.
  2. Conversational clause-by-clause emotional acting (`actingClauses`) removing robotic mid-sentence comma stops.
  3. Preserving existing adult voices (`preserveExisting: true` on Bu Rina) and `--lock-timeline` mode to lock
     each line cleanly into an existing rendered 3D frame sequence without drifting or overlapping.
  4. User custom recordings override: if `story/voice/custom/line_XX.wav` exists, uses it automatically.
"""
import asyncio
import difflib
import json
import re
import subprocess
import sys
import wave
from pathlib import Path
import numpy as np

SR = 48000
ROOT = Path(__file__).resolve().parent.parent


def norm(s: str) -> str:
    s_low = re.sub(r"[^a-z0-9]", "", s.lower())
    # Normalize expressive vowel elongations like "buuu" -> "bu" for clean token matching
    s_low = re.sub(r"([aiueo])\1{2,}", r"\1", s_low)
    return s_low


def read_wav_mono(path: Path) -> np.ndarray:
    with wave.open(str(path), "rb") as wf:
        assert wf.getnchannels() == 1 and wf.getsampwidth() == 2 and wf.getframerate() == SR
        raw = wf.readframes(wf.getnframes())
    return np.frombuffer(raw, dtype=np.int16).astype(np.float32) / 32768.0


def write_wav_mono(path: Path, samples: np.ndarray) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    clipped = np.clip(samples, -0.99, 0.99)
    pcm = (clipped * 32767.0).astype(np.int16)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm.tobytes())


def build_kid_af(kp: dict, f0_mult: float = 1.0, tempo: float = 1.05) -> str:
    tract = float(kp.get("tractScale", 1.25))
    f0 = float(kp.get("f0Adjust", 1.18)) * f0_mult
    chest_db = float(kp.get("chestDb", 1.5))
    treble_db = float(kp.get("trebleDb", -1.5))
    tremor = bool(kp.get("tremor", False))
    inv_tempo = 1.0 / tract

    parts = [
        f"aresample={SR}",
        f"asetrate={int(round(SR * tract))}",
        f"aresample={SR}",
        f"atempo={inv_tempo:.5f}",
        f"rubberband=pitch={f0:.4f}:tempo={tempo:.4f}:formant=preserved:pitchq=quality:detector=soft:window=short",
        "highpass=f=115",
        f"equalizer=f=280:t=q:w=1.1:g={chest_db}",
        "equalizer=f=1300:t=q:w=1.3:g=2.2",
        f"equalizer=f=5500:t=q:w=1.2:g={treble_db}",
    ]
    if tremor:
        parts.append("vibrato=f=6.5:d=0.11")
    parts.append("aecho=0.88:0.88:16|27:0.055|0.03")
    return ",".join(parts)


async def synth_edge_raw(text: str, voice: str, rate: str, pitch: str, mp3_out: Path) -> list[dict]:
    import edge_tts

    comm = edge_tts.Communicate(text, voice, rate=rate, pitch=pitch, boundary="WordBoundary")
    audio_bytes = bytearray()
    boundaries = []
    async for chunk in comm.stream():
        ctype = chunk.get("type")
        if ctype == "audio":
            audio_bytes.extend(chunk["data"])
        elif ctype == "WordBoundary":
            s = chunk.get("offset", 0) / 1e7
            d = max(0.04, chunk.get("duration", 0) / 1e7)
            boundaries.append({"text": chunk.get("text", ""), "s": s, "e": s + d})
    if not audio_bytes:
        raise RuntimeError("No audio bytes returned from edge-tts")
    mp3_out.parent.mkdir(parents=True, exist_ok=True)
    mp3_out.write_bytes(bytes(audio_bytes))
    return boundaries


def trim_with_boundaries(samples: np.ndarray, boundaries: list[dict], time_scale: float = 1.0) -> tuple[np.ndarray, list[dict]]:
    """Scale raw boundaries by 1/tempo and trim leading/trailing silence sample-accurately."""
    scaled = [{"text": b["text"], "s": b["s"] / time_scale, "e": b["e"] / time_scale} for b in boundaries]
    thr = 0.015
    nz = np.where(np.abs(samples) > thr)[0]
    if len(nz) > 0:
        i0 = max(0, int(nz[0]) - int(0.015 * SR))
        i1 = min(len(samples), int(nz[-1]) + int(0.038 * SR))
    else:
        i0, i1 = 0, len(samples)
    trimmed = samples[i0:i1]
    lead = i0 / SR
    dur = len(trimmed) / SR
    out_b = []
    for b in scaled:
        bs = max(0.0, b["s"] - lead)
        be = max(bs + 0.035, min(dur, b["e"] - lead))
        if bs < dur:
            out_b.append({"text": b["text"], "s": bs, "e": be})
    return trimmed, out_b


def align_tokens_to_boundaries(tokens: list[str], boundaries: list[dict], clip_dur: float) -> list[dict]:
    if not tokens:
        return []
    if not boundaries:
        step = clip_dur / len(tokens)
        return [{"w": tok, "s": i * step, "e": min(clip_dur, (i + 0.9) * step)} for i, tok in enumerate(tokens)]

    t_norms = [norm(t) or f"tok{i}" for i, t in enumerate(tokens)]
    b_norms = [norm(b["text"]) or f"bnd{j}" for j, b in enumerate(boundaries)]

    sm = difflib.SequenceMatcher(a=t_norms, b=b_norms, autojunk=False)
    tok_spans: list[list[float] | None] = [None] * len(tokens)

    for tag, i1, i2, j1, j2 in sm.get_opcodes():
        if tag == "equal":
            for dt in range(i2 - i1):
                b = boundaries[j1 + dt]
                tok_spans[i1 + dt] = [b["s"], b["e"]]
        elif tag == "replace" and (i2 - i1) > 0 and (j2 - j1) > 0:
            span_s = boundaries[j1]["s"]
            span_e = boundaries[j2 - 1]["e"]
            step = max(0.04, (span_e - span_s) / (i2 - i1))
            for k, ti in enumerate(range(i1, i2)):
                tok_spans[ti] = [span_s + k * step, min(clip_dur, span_s + (k + 0.92) * step)]

    for ti, tok in enumerate(tokens):
        if "-" in tok and tok_spans[ti] is not None:
            parts = [norm(p) for p in tok.split("-") if norm(p)]
            if len(parts) == 2:
                for bj in range(len(boundaries) - 1):
                    if b_norms[bj] == parts[0] and b_norms[bj + 1] == parts[1]:
                        tok_spans[ti] = [boundaries[bj]["s"], boundaries[bj + 1]["e"]]
                        break

    for i in range(len(tokens)):
        if tok_spans[i] is None:
            prev_e = tok_spans[i - 1][1] if i > 0 and tok_spans[i - 1] else 0.0
            nxt_idx = next((k for k in range(i + 1, len(tokens)) if tok_spans[k] is not None), None)
            nxt_s = tok_spans[nxt_idx][0] if nxt_idx is not None else clip_dur
            count = (nxt_idx - i) if nxt_idx is not None else (len(tokens) - i)
            step = max(0.04, (max(prev_e + 0.04 * count, nxt_s) - prev_e) / max(1, count))
            tok_spans[i] = [min(clip_dur - 0.03, prev_e), min(clip_dur, prev_e + step * 0.92)]

    out = []
    for tok, sp in zip(tokens, tok_spans):
        assert sp is not None
        s = max(0.0, min(clip_dur - 0.03, sp[0]))
        e = max(s + 0.035, min(clip_dur, sp[1]))
        out.append({"w": tok, "s": s, "e": e})
    return out


async def synth_acted_kid_line(line: dict, cinfo: dict, lines_dir: Path) -> tuple[np.ndarray, list[dict]]:
    lid = int(line["id"])
    kp = cinfo.get("kidProfile", {})
    clauses = line.get("actingClauses") or [{"spoken": line["text"], "rate": cinfo.get("rate", "+22%"), "pitch": cinfo.get("pitch", "+18Hz")}]

    clause_pcms: list[np.ndarray] = []
    merged_bounds: list[dict] = []
    offset_sec = 0.0
    base_tempo = 1.05

    for ci, cl in enumerate(clauses):
        mp3_c = lines_dir / f"line_{lid:02d}_c{ci}.mp3"
        wav_c = lines_dir / f"line_{lid:02d}_c{ci}.wav"
        raw_bounds = await synth_edge_raw(
            text=cl["spoken"],
            voice=cinfo["voice"],
            rate=cl.get("rate", cinfo.get("rate", "+24%")),
            pitch=cl.get("pitch", cinfo.get("pitch", "+20Hz")),
            mp3_out=mp3_c,
        )
        af = build_kid_af(kp, f0_mult=float(cl.get("f0Mult", 1.0)), tempo=base_tempo)
        subprocess.run(
            ["ffmpeg", "-y", "-v", "error", "-i", str(mp3_c), "-af", af, "-ac", "1", "-ar", str(SR), str(wav_c)],
            check=True,
        )
        raw_pcm = read_wav_mono(wav_c)
        c_pcm, c_bounds = trim_with_boundaries(raw_pcm, raw_bounds, time_scale=base_tempo)
        vol = float(cl.get("vol", 0.88))
        pk = float(np.max(np.abs(c_pcm))) if len(c_pcm) else 0.0
        if pk > 1e-4:
            c_pcm = c_pcm * (vol / pk)

        for b in c_bounds:
            merged_bounds.append({"text": b["text"], "s": offset_sec + b["s"], "e": offset_sec + b["e"]})
        clause_pcms.append(c_pcm)
        offset_sec += len(c_pcm) / SR

        gap_ms = int(cl.get("gapMs", 0))
        if gap_ms > 0 and ci < len(clauses) - 1:
            gap_n = int((gap_ms / 1000.0) * SR)
            clause_pcms.append(np.zeros(gap_n, dtype=np.float32))
            offset_sec += gap_n / SR

    return np.concatenate(clause_pcms), merged_bounds


def fit_to_slot(samples: np.ndarray, boundaries: list[dict], orig_dur: float, max_dur: float, tmp_dir: Path, lid: int) -> tuple[np.ndarray, list[dict]]:
    """Ensure kid line fits cleanly inside its 3D scene slot without overlapping the next line."""
    cur_dur = len(samples) / SR
    if cur_dur <= max_dur and cur_dur >= orig_dur * 0.76:
        return samples, boundaries

    target = min(max_dur * 0.97, max(orig_dur * 0.86, min(cur_dur, orig_dur)))
    tempo = cur_dur / max(0.25, target)
    tempo = max(0.84, min(1.26, tempo))
    if abs(tempo - 1.0) < 0.03:
        return samples, boundaries

    in_w = tmp_dir / f"fit_in_{lid:02d}.wav"
    out_w = tmp_dir / f"fit_out_{lid:02d}.wav"
    write_wav_mono(in_w, samples)
    subprocess.run(
        [
            "ffmpeg", "-y", "-v", "error", "-i", str(in_w),
            "-af", f"rubberband=tempo={tempo:.4f}:formant=preserved:pitchq=quality:detector=soft",
            "-ac", "1", "-ar", str(SR), str(out_w),
        ],
        check=True,
    )
    fitted = read_wav_mono(out_w)
    if len(fitted) > int(max_dur * SR):
        fitted = fitted[: int(max_dur * SR)]
    new_dur = len(fitted) / SR
    scale = new_dur / max(1e-4, cur_dur)
    new_bounds = [{"text": b["text"], "s": b["s"] * scale, "e": min(new_dur, b["e"] * scale)} for b in boundaries]
    return fitted, new_bounds


async def main():
    lock_timeline = "--lock-timeline" in sys.argv
    cfg = json.loads((ROOT / "script.json").read_text(encoding="utf-8"))
    fps = int(cfg.get("fps", 30))
    chars = cfg["characters"]
    lines_dir = ROOT / "story" / "voice" / "lines"
    custom_dir = ROOT / "story" / "voice" / "custom"
    lines_dir.mkdir(parents=True, exist_ok=True)

    prev_meta_path = ROOT / "story" / "voice" / "lines_meta.json"
    prev_words_path = ROOT / "story" / "voice" / "words.json"
    prev_meta = json.loads(prev_meta_path.read_text(encoding="utf-8")) if (lock_timeline and prev_meta_path.exists()) else None
    prev_words = json.loads(prev_words_path.read_text(encoding="utf-8")) if (lock_timeline and prev_words_path.exists()) else []

    prev_line_map = {int(l["id"]): l for l in prev_meta["lines"]} if prev_meta else {}
    prev_words_by_line: dict[int, list[dict]] = {}
    for w in prev_words:
        prev_words_by_line.setdefault(int(w["line"]), []).append(w)

    all_words = []
    lines_meta = []

    if prev_meta:
        total_frames = int(prev_meta["totalFrames"])
        total_samples = int(round((total_frames / fps) * SR))
        master = np.zeros(total_samples, dtype=np.float32)
    else:
        total_frames = 0
        master = np.zeros(0, dtype=np.float32)
        master_chunks: list[np.ndarray] = []
        cur_t = float(cfg.get("introSilenceSec", 1.15))
        master_chunks.append(np.zeros(int(cur_t * SR), dtype=np.float32))

    cfg_lines = cfg["lines"]
    for idx_l, line in enumerate(cfg_lines):
        lid = int(line["id"])
        spk = line["speaker"]
        cinfo = chars[spk]
        text = line["text"].strip()
        tokens = text.split()
        cap_color = line.get("captionColor") or cinfo.get("subtitleColor", "#FFFFFF")
        trim_wav = lines_dir / f"line_{lid:02d}.wav"
        custom_wav = custom_dir / f"line_{lid:02d}.wav"

        # 1) Preserve existing Bu Rina voice untouched when requested!
        if cinfo.get("preserveExisting") and trim_wav.exists() and lid in prev_line_map and lid in prev_words_by_line:
            trimmed = read_wav_mono(trim_wav)
            pl = prev_line_map[lid]
            if prev_meta:
                s_idx = int(round(pl["s"] * SR))
                e_idx = min(len(master), s_idx + len(trimmed))
                master[s_idx:e_idx] = trimmed[: e_idx - s_idx]
                lines_meta.append(pl)
                all_words.extend(prev_words_by_line[lid])
                print(f"  [PRESERVED] L{lid:02d} ({cinfo['displayName']}): {pl['s']:.2f}s-{pl['e']:.2f}s")
                continue

        # 2) Custom user WAV override if placed in story/voice/custom/line_XX.wav
        if custom_wav.exists():
            raw_c = lines_dir / f"line_{lid:02d}_custom48.wav"
            subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(custom_wav), "-ac", "1", "-ar", str(SR), str(raw_c)], check=True)
            trimmed = read_wav_mono(raw_c)
            boundaries = []
        elif cinfo.get("kidProfile", {}).get("enabled"):
            trimmed, boundaries = await synth_acted_kid_line(line, cinfo, lines_dir)
        else:
            mp3_p = lines_dir / f"line_{lid:02d}.mp3"
            raw_w = lines_dir / f"line_{lid:02d}_raw.wav"
            raw_b = await synth_edge_raw(text, cinfo["voice"], cinfo.get("rate", "+25%"), cinfo.get("pitch", "+0Hz"), mp3_p)
            subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", str(mp3_p), "-ac", "1", "-ar", str(SR), str(raw_w)], check=True)
            trimmed, boundaries = trim_with_boundaries(read_wav_mono(raw_w), raw_b, 1.0)

        if prev_meta and lid in prev_line_map:
            pl = prev_line_map[lid]
            slot_s = float(pl["s"])
            orig_dur = float(pl["e"]) - slot_s
            if idx_l + 1 < len(cfg_lines):
                nxt_lid = int(cfg_lines[idx_l + 1]["id"])
                nxt_s = float(prev_line_map[nxt_lid]["s"])
                # Preserve the comedic cricket_chirp gap after Line 7, otherwise leave >=0.10s clean breath
                min_gap = 0.68 if lid == 7 else 0.10
                max_dur = max(0.5, nxt_s - min_gap - slot_s)
            else:
                max_dur = max(orig_dur, (total_frames / fps) - 0.35 - slot_s)

            trimmed, boundaries = fit_to_slot(trimmed, boundaries, orig_dur, max_dur, lines_dir, lid)
            write_wav_mono(trim_wav, trimmed)

            clip_dur = len(trimmed) / SR
            aligned = align_tokens_to_boundaries(tokens, boundaries, clip_dur)
            s_idx = int(round(slot_s * SR))
            e_idx = min(len(master), s_idx + len(trimmed))
            master[s_idx:e_idx] = trimmed[: e_idx - s_idx]

            line_start = slot_s
            line_end = slot_s + clip_dur
        else:
            pause_before = float(line.get("pauseBeforeSec", 0.0))
            pause_after = float(line.get("pauseAfterSec", 0.18))
            if pause_before > 0:
                master_chunks.append(np.zeros(int(pause_before * SR), dtype=np.float32))
                cur_t += pause_before
            write_wav_mono(trim_wav, trimmed)
            clip_dur = len(trimmed) / SR
            aligned = align_tokens_to_boundaries(tokens, boundaries, clip_dur)
            line_start = cur_t
            line_end = cur_t + clip_dur
            master_chunks.append(trimmed)
            cur_t += clip_dur
            if pause_after > 0:
                master_chunks.append(np.zeros(int(pause_after * SR), dtype=np.float32))
                cur_t += pause_after

        for wi, w in enumerate(aligned):
            all_words.append(
                {
                    "w": w["w"],
                    "line": lid,
                    "idx": wi,
                    "speaker": spk,
                    "speakerName": cinfo["displayName"],
                    "color": cap_color,
                    "s": round(line_start + w["s"], 3),
                    "e": round(line_start + w["e"], 3),
                }
            )

        lines_meta.append(
            {
                "id": lid,
                "scene": line.get("scene", 1),
                "speaker": spk,
                "speakerName": cinfo["displayName"],
                "emotion": line.get("emotion", "neutral"),
                "color": cap_color,
                "s": round(line_start, 3),
                "e": round(line_end, 3),
                "f0": round(line_start * fps),
                "f1": round(line_end * fps),
                "wordCount": len(tokens),
                "text": text,
            }
        )
        print(f"  [KID-VOICE] L{lid:02d} ({cinfo['displayName']:7s}): {line_start:5.2f}s-{line_end:5.2f}s | {text[:52]}")

    if not prev_meta:
        outro = float(cfg.get("outroHoldSec", 1.15))
        master_chunks.append(np.zeros(int(outro * SR), dtype=np.float32))
        cur_t += outro
        total_frames = int(np.ceil(cur_t * fps))
        target_samples = int(round((total_frames / fps) * SR))
        master = np.concatenate(master_chunks)
        if len(master) < target_samples:
            master = np.concatenate([master, np.zeros(target_samples - len(master), dtype=np.float32)])
        else:
            master = master[:target_samples]

    write_wav_mono(ROOT / "story" / "voice" / "voice_t.wav", master)

    timeline = {
        "title": cfg.get("title", "Tragedi Bangku Belakang"),
        "fps": fps,
        "width": int(cfg.get("width", 1080)),
        "height": int(cfg.get("height", 1920)),
        "totalFrames": total_frames,
        "durationSec": round(total_frames / fps, 3),
        "ttsEngine": "kid-vocal-tract-acted",
        "lines": lines_meta,
    }

    for p in [ROOT / "story" / "voice" / "words.json", ROOT / "src" / "classroom" / "words.json"]:
        p.write_text(json.dumps(all_words, indent=2, ensure_ascii=False), encoding="utf-8")
    for p in [ROOT / "story" / "voice" / "lines_meta.json", ROOT / "src" / "classroom" / "timeline.json"]:
        p.write_text(json.dumps(timeline, indent=2, ensure_ascii=False), encoding="utf-8")

    print(f"DONE kid voiceover: {len(lines_meta)} lines, {len(all_words)} words, {timeline['durationSec']}s ({total_frames}f)")


if __name__ == "__main__":
    asyncio.run(main())
