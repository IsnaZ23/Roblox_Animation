"""
Build a new dialogue variant video on top of the existing 1,608 rendered 3D frames (`out/frames/element-%04d.jpeg`)
without overwriting the previous video outputs!

Usage:
  py scripts/build_variant.py script_dialog_baru.json output_dialog_baru.mp4 v2
"""
import asyncio
import json
import shutil
import subprocess
import sys
from pathlib import Path
import numpy as np

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
from scripts import generate_voice as gv


async def synth_variant_voices(cfg: dict, ref_meta: dict, vdir: Path) -> tuple[list[dict], dict]:
    fps = int(ref_meta["fps"])
    total_frames = int(ref_meta["totalFrames"])
    total_samples = int(round((total_frames / fps) * gv.SR))
    master = np.zeros(total_samples, dtype=np.float32)

    lines_dir = vdir / "lines"
    lines_dir.mkdir(parents=True, exist_ok=True)

    chars = cfg["characters"]
    ref_line_map = {int(l["id"]): l for l in ref_meta["lines"]}
    cfg_lines = cfg["lines"]

    all_words = []
    lines_meta = []

    for idx_l, line in enumerate(cfg_lines):
        lid = int(line["id"])
        spk = line["speaker"]
        cinfo = chars[spk]
        text = line["text"].strip()
        tokens = text.split()
        cap_color = line.get("captionColor") or cinfo.get("subtitleColor", "#FFFFFF")
        trim_wav = lines_dir / f"line_{lid:02d}.wav"

        if cinfo.get("kidProfile", {}).get("enabled"):
            trimmed, boundaries = await gv.synth_acted_kid_line(line, cinfo, lines_dir)
        else:
            # Adult voice (Bu Rina's exact original voice settings: id-ID-GadisNeural, rate +30%, pitch -12Hz!)
            mp3_p = lines_dir / f"line_{lid:02d}.mp3"
            raw_w = lines_dir / f"line_{lid:02d}_raw.wav"
            raw_b = await gv.synth_edge_raw(
                text,
                cinfo["voice"],
                cinfo.get("rate", "+30%"),
                cinfo.get("pitch", "-12Hz"),
                mp3_p,
            )
            subprocess.run(
                ["ffmpeg", "-y", "-v", "error", "-i", str(mp3_p), "-ac", "1", "-ar", str(gv.SR), str(raw_w)],
                check=True,
            )
            raw_samples = gv.read_wav_mono(raw_w)
            trimmed, boundaries = gv.trim_with_boundaries(raw_samples, raw_b, 1.0)
            # Compact internal comma pause (>140ms) sample-accurately just like original Bu Rina voice!
            blk = int(0.02 * gv.SR)
            n_blk = len(trimmed) // blk
            if n_blk > 10:
                keep_mask = np.ones(len(trimmed), dtype=bool)
                sil_run = 0
                for bi in range(n_blk):
                    if float(np.max(np.abs(trimmed[bi * blk : (bi + 1) * blk]))) < 0.015:
                        sil_run += 1
                        if sil_run > 7:
                            keep_mask[bi * blk : (bi + 1) * blk] = False
                    else:
                        sil_run = 0
                idx_map = np.maximum(0, np.cumsum(keep_mask) - 1)
                trimmed = trimmed[keep_mask]
                for b in boundaries:
                    si = min(len(idx_map) - 1, max(0, int(round(b["s"] * gv.SR))))
                    ei = min(len(idx_map) - 1, max(0, int(round(b["e"] * gv.SR))))
                    b["s"] = float(idx_map[si]) / gv.SR
                    b["e"] = max(b["s"] + 0.04, float(idx_map[ei]) / gv.SR)
            pk = float(np.max(np.abs(trimmed))) if len(trimmed) else 0.0
            if pk > 1e-4:
                trimmed = trimmed * (0.88 / pk)

        pl = ref_line_map[lid]
        slot_s = float(pl["s"])
        orig_dur = float(pl["e"]) - slot_s
        if idx_l + 1 < len(cfg_lines):
            nxt_lid = int(cfg_lines[idx_l + 1]["id"])
            nxt_s = float(ref_line_map[nxt_lid]["s"])
            min_gap = 0.68 if lid == 7 else 0.10
            max_dur = max(0.5, nxt_s - min_gap - slot_s)
        else:
            max_dur = max(orig_dur, (total_frames / fps) - 0.35 - slot_s)

        trimmed, boundaries = gv.fit_to_slot(trimmed, boundaries, orig_dur, max_dur, lines_dir, lid)
        gv.write_wav_mono(trim_wav, trimmed)

        clip_dur = len(trimmed) / gv.SR
        aligned = gv.align_tokens_to_boundaries(tokens, boundaries, clip_dur)
        s_idx = int(round(slot_s * gv.SR))
        e_idx = min(len(master), s_idx + len(trimmed))
        master[s_idx:e_idx] = trimmed[: e_idx - s_idx]

        line_start = slot_s
        line_end = slot_s + clip_dur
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
        tag = "KID-VOICE" if cinfo.get("kidProfile", {}).get("enabled") else "BU-GURU-LAMA"
        print(f"  [{tag:12s}] L{lid:02d} ({cinfo['displayName']:7s}): {line_start:5.2f}s-{line_end:5.2f}s | {text[:52]}")

    gv.write_wav_mono(vdir / "voice_t.wav", master)
    timeline = {
        "title": cfg.get("title", "Tragedi Bangku Belakang V2"),
        "fps": fps,
        "width": int(ref_meta["width"]),
        "height": int(ref_meta["height"]),
        "totalFrames": total_frames,
        "durationSec": round(total_frames / fps, 3),
        "ttsEngine": "kid-acted + old-teacher",
        "lines": lines_meta,
    }
    (vdir / "words.json").write_text(json.dumps(all_words, indent=2, ensure_ascii=False), encoding="utf-8")
    (vdir / "lines_meta.json").write_text(json.dumps(timeline, indent=2, ensure_ascii=False), encoding="utf-8")
    return all_words, timeline


def main():
    script_rel = sys.argv[1] if len(sys.argv) > 1 else "script_dialog_baru.json"
    out_mp4_name = sys.argv[2] if len(sys.argv) > 2 else "output_dialog_baru.mp4"
    tag = sys.argv[3] if len(sys.argv) > 3 else "v2"

    cfg_path = ROOT / script_rel
    cfg = json.loads(cfg_path.read_text(encoding="utf-8"))
    ref_meta = json.loads((ROOT / "story" / "voice" / "lines_meta.json").read_text(encoding="utf-8"))

    v_voice_dir = ROOT / "story" / f"voice_{tag}"
    v_cap_dir = ROOT / "out" / f"captions_{tag}"
    v_final_dir = ROOT / "out" / f"final_{tag}"
    v_qa_dir = ROOT / "out" / f"qa_{tag}"
    for d in (v_voice_dir, v_cap_dir, v_final_dir, v_qa_dir):
        d.mkdir(parents=True, exist_ok=True)

    # Back up v1 active voice/script files so we can reuse mix_audio.py & make_captions.py cleanly, then restore v1!
    bak_dir = ROOT / "story" / "_bak_v1"
    bak_dir.mkdir(parents=True, exist_ok=True)
    shutil.copy2(ROOT / "script.json", bak_dir / "script.json")
    for fn in ("voice_t.wav", "words.json", "lines_meta.json"):
        shutil.copy2(ROOT / "story" / "voice" / fn, bak_dir / fn)
    shutil.copy2(ROOT / "audio" / "mix.wav", bak_dir / "mix.wav")

    try:
        print(f"=== [1/4] Synthesizing new dialogue ({script_rel}) ===")
        asyncio.run(synth_variant_voices(cfg, ref_meta, v_voice_dir))

        # Temporarily place v2 voice + script into active slots for mix_audio.py & make_captions.py
        shutil.copy2(cfg_path, ROOT / "script.json")
        for fn in ("voice_t.wav", "words.json", "lines_meta.json"):
            shutil.copy2(v_voice_dir / fn, ROOT / "story" / "voice" / fn)

        print("=== [2/4] Mixing SFX + ducked BGM ===")
        subprocess.run([sys.executable, "scripts/mix_audio.py"], cwd=str(ROOT), check=True)
        shutil.copy2(ROOT / "audio" / "mix.wav", ROOT / "audio" / f"mix_{tag}.wav")
        shutil.copy2(ROOT / "audio" / "cues.md", ROOT / "audio" / f"cues_{tag}.md")

        print("=== [3/4] Generating Shorts-safe captions for new dialogue ===")
        subprocess.run([sys.executable, "scripts/make_captions.py"], cwd=str(ROOT), check=True)
        for fn in ("captions.json", "captions_alpha.mov", "captions_green.mp4"):
            shutil.copy2(ROOT / "out" / "captions" / fn, v_cap_dir / fn)

        print(f"=== [4/4] Encoding {out_mp4_name} & running QA ===")
        # Fast mux of existing clean.mp4 3D video stream with new mix_{tag}.wav!
        clean_v2 = v_final_dir / "clean.mp4"
        cap_v2 = v_final_dir / "captioned.mp4"
        subprocess.run(
            [
                "ffmpeg", "-y", "-v", "error",
                "-i", str(ROOT / "out" / "final" / "clean.mp4"),
                "-i", str(ROOT / "audio" / f"mix_{tag}.wav"),
                "-map", "0:v:0", "-map", "1:a:0",
                "-c:v", "copy", "-c:a", "aac", "-b:a", "256k",
                "-movflags", "+faststart", str(clean_v2),
            ],
            check=True,
        )
        subprocess.run(
            [
                "ffmpeg", "-y", "-v", "error",
                "-i", str(clean_v2),
                "-i", str(v_cap_dir / "captions_alpha.mov"),
                "-filter_complex", "[0:v][1:v]overlay=format=auto",
                "-map", "0:a:0",
                "-c:v", "libx264", "-crf", "17", "-preset", "fast", "-pix_fmt", "yuv420p",
                "-c:a", "copy", "-movflags", "+faststart", str(cap_v2),
            ],
            check=True,
        )
        shutil.copy2(cap_v2, ROOT / out_mp4_name)

        qa_script = ROOT.parent / ".agents" / "skills" / "roblox-reels" / "scripts" / "short_qa.py"
        if qa_script.exists():
            subprocess.run([sys.executable, str(qa_script), str(cap_v2), str(v_qa_dir)], check=True)

        print(f"\nVARIANT COMPLETE -> {ROOT / out_mp4_name}")
    finally:
        # Restore v1 files so previous setup stays intact
        shutil.copy2(bak_dir / "script.json", ROOT / "script.json")
        for fn in ("voice_t.wav", "words.json", "lines_meta.json"):
            shutil.copy2(bak_dir / fn, ROOT / "story" / "voice" / fn)
        shutil.copy2(bak_dir / "mix.wav", ROOT / "audio" / "mix.wav")
        shutil.rmtree(bak_dir, ignore_errors=True)


if __name__ == "__main__":
    main()
