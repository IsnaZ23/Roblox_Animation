"""
Shorts-safe word-synced captions generator for "Tragedi Bangku Belakang"
(adapted from roblox-reels captions.py for Windows fonts + script.json speaker colors & keywords).

Outputs:
  - out/captions/captions.json
  - out/captions/captions_alpha.mov  (ProRes 4444 transparent overlay)
  - out/captions/captions_green.mp4  (Chroma-key green-screen clip)
"""
import itertools
import json
import re
import subprocess
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent

GLUE_ID = {
    "di", "ke", "dari", "yang", "dan", "atau", "itu", "ini", "ada",
    "apa", "kok", "sama", "pada", "buat", "si", "bu", "ya",
}


def pick_font_path() -> str:
    candidates = [
        r"C:\Windows\Fonts\arialbd.ttf",
        r"C:\Windows\Fonts\segoeuib.ttf",
        r"C:\Windows\Fonts\tahomabd.ttf",
        r"C:\Windows\Fonts\impact.ttf",
        "/usr/share/fonts/dejavu/DejaVuSans-Bold.ttf",
    ]
    for c in candidates:
        if Path(c).exists():
            return c
    raise FileNotFoundError("No bold TTF font found")


def hex_to_rgba(h: str) -> tuple[int, int, int, int]:
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), 255)


def main():
    cfg = json.loads((ROOT / "script.json").read_text(encoding="utf-8"))
    timeline = json.loads((ROOT / "story" / "voice" / "lines_meta.json").read_text(encoding="utf-8"))
    words = json.loads((ROOT / "story" / "voice" / "words.json").read_text(encoding="utf-8"))

    W = int(timeline["width"])
    H = int(timeline["height"])
    fps = int(timeline["fps"])
    total_frames = int(timeline["totalFrames"])

    st = cfg.get("subtitleStyle", {})
    y_ratio = float(st.get("yPositionRatio", 0.715))
    size_ratio = float(st.get("fontSizeRatio", 0.033))
    max_words = int(st.get("maxWordsPerChunk", 3))
    max_width = float(st.get("maxWidthRatio", 0.63))
    key_rgba = hex_to_rgba(st.get("keyColor", "#FFD21F"))
    outline_rgba = hex_to_rgba(st.get("outlineColor", "#0B0A0C"))
    keywords = {k.strip().upper() for k in st.get("keywords", []) if k.strip()}

    outdir = ROOT / "out" / "captions"
    outdir.mkdir(parents=True, exist_ok=True)

    font_path = pick_font_path()
    base_px = round(size_ratio * H)
    font = ImageFont.truetype(font_path, base_px)
    stroke = max(3, round(base_px * 0.14))
    shadow = max(3, round(base_px * 0.10))

    def clean_tok(s: str) -> str:
        return re.sub(r'["“”]', "", s).upper()

    def measure(text: str) -> float:
        return font.getlength(text) + 2 * stroke + shadow

    # Group into phrases per speaker line & punctuation / pause > 0.28s
    gap_thr = 0.28
    hold_sec = 0.22
    phrases, cur = [], []
    for i, w in enumerate(words):
        cur.append(i)
        nxt = words[i + 1] if i + 1 < len(words) else None
        speaker_changed = nxt is not None and nxt["line"] != w["line"]
        punct_break = bool(re.search(r"[.,?!]+$", w["w"]))
        pause_break = nxt is not None and (nxt["s"] - w["e"] > gap_thr)
        if nxt is None or speaker_changed or punct_break or pause_break:
            phrases.append(cur)
            cur = []

    nm = lambda j: re.sub(r"[^a-z0-9]", "", words[j]["w"].lower())
    fits = lambda c: measure(" ".join(clean_tok(words[j]["w"]) for j in c)) <= max_width * W

    def split_phrase(ph: list[int]) -> list[list[int]]:
        n = len(ph)
        if n <= max_words and fits(ph):
            return [ph]
        best = None
        for k in range(2, n + 1):
            for cuts in itertools.combinations(range(1, n), k - 1):
                parts = [ph[s:e] for s, e in zip((0,) + cuts, cuts + (n,))]
                if any(len(p) > max_words or not fits(p) for p in parts):
                    continue
                bad = sum(10 if nm(ph[c - 1]) in GLUE_ID else 0 for c in cuts) + sum(3 for p in parts if len(p) == 1)
                spread = max(len(p) for p in parts) - min(len(p) for p in parts)
                score = (bad, spread)
                if best is None or score < best[0]:
                    best = (score, parts)
            if best:
                return best[1]
        return [[j] for j in ph]

    chunks = [p for ph in phrases for p in split_phrase(ph)]
    caps = []
    for idx, c in enumerate(chunks):
        s = words[c[0]]["s"]
        e_last = words[c[-1]]["e"]
        nxt_s = words[chunks[idx + 1][0]]["s"] if idx + 1 < len(chunks) else None
        same_line = idx + 1 < len(chunks) and words[chunks[idx + 1][0]]["line"] == words[c[-1]]["line"]
        if nxt_s is not None and same_line and (nxt_s - e_last <= gap_thr):
            e = nxt_s
        elif nxt_s is not None:
            e = min(nxt_s - 0.02, e_last + hold_sec)
        else:
            e = e_last + hold_sec
        e = max(s + 0.08, e)
        spk_name = words[c[0]]["speakerName"]
        spk_col = hex_to_rgba(words[c[0]].get("color", "#FFFFFF"))
        caps.append(
            {
                "speaker": spk_name,
                "speakerRgba": spk_col,
                "text": " ".join(clean_tok(words[j]["w"]) for j in c),
                "in": round(s, 3),
                "out": round(e, 3),
                "f0": round(s * fps),
                "f1": round(e * fps),
            }
        )

    tag_font = ImageFont.truetype(font_path, max(18, round(base_px * 0.46)))
    tag_stroke = max(2, round(stroke * 0.6))

    def draw_caption(cap: dict, scale: float) -> Image.Image:
        img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
        d = ImageDraw.Draw(img)
        toks = cap["text"].split()
        big = font if scale == 1.0 else ImageFont.truetype(font_path, max(8, round(base_px * scale)))
        st_w = max(2, round(stroke * scale))
        sh_w = max(2, round(shadow * scale))
        sp = big.getlength(" ")
        widths = [big.getlength(t) for t in toks]
        total_w = sum(widths) + sp * (len(toks) - 1)
        # Auto shrink slightly if a single super-long word exceeds safe max_width
        if total_w + 2 * st_w + sh_w > max_width * W:
            shrink = (max_width * W) / (total_w + 2 * st_w + sh_w)
            big = ImageFont.truetype(font_path, max(8, round(base_px * scale * shrink)))
            sp = big.getlength(" ")
            widths = [big.getlength(t) for t in toks]
            total_w = sum(widths) + sp * (len(toks) - 1)

        asc = big.getbbox("H")
        cy = y_ratio * H
        top = cy - (asc[1] + asc[3]) / 2
        x = (W - total_w) / 2

        # Small colored speaker tag pill above the subtitle line
        spk_label = f"[{cap['speaker'].upper()}]"
        tw = tag_font.getlength(spk_label)
        tx = (W - tw) / 2
        ty = top - round(base_px * 0.62)
        d.text((tx + 3, ty + 3), spk_label, font=tag_font, fill=outline_rgba, stroke_width=tag_stroke, stroke_fill=outline_rgba)
        d.text((tx, ty), spk_label, font=tag_font, fill=cap["speakerRgba"], stroke_width=tag_stroke, stroke_fill=outline_rgba)

        for pass_name in ("shadow", "text"):
            xx = x
            for tok, wdt in zip(toks, widths):
                clean_alpha = re.sub(r"[^A-Z0-9]", "", tok)
                is_key = clean_alpha in keywords
                if pass_name == "shadow":
                    d.text(
                        (xx + sh_w, top + sh_w),
                        tok,
                        font=big,
                        fill=outline_rgba,
                        stroke_width=st_w,
                        stroke_fill=outline_rgba,
                    )
                else:
                    col = key_rgba if is_key else (255, 255, 255, 255)
                    d.text(
                        (xx, top),
                        tok,
                        font=big,
                        fill=col,
                        stroke_width=st_w,
                        stroke_fill=outline_rgba,
                    )
                xx += wdt + sp
        return img

    # Safe-zone check at 1.06 pop peak
    reach = [1.0, 0.0, 1.0, 0.0]
    warnings = 0
    for c in caps:
        bb = draw_caption(c, 1.06).getbbox()
        if not bb:
            continue
        x0, y0, x1, y1 = bb[0] / W, bb[1] / H, bb[2] / W, bb[3] / H
        reach = [min(reach[0], x0), max(reach[1], x1), min(reach[2], y0), max(reach[3], y1)]
        if x1 > 0.84 or x0 < 0.14 or y1 > 0.77 or y0 < 0.08:
            print("WARNING outside Shorts safe zone:", c["text"], f"(x:{x0:.2f}-{x1:.2f}, y:{y0:.2f}-{y1:.2f})")
            warnings += 1

    print(f"Captions count: {len(caps)}, warnings: {warnings}, "
          f"reach width: {reach[0]*100:.1f}%-{reach[1]*100:.1f}%, height: {reach[2]*100:.1f}%-{reach[3]*100:.1f}%")
    (outdir / "captions.json").write_text(
        json.dumps(
            [{"speaker": c["speaker"], "text": c["text"], "in": c["in"], "out": c["out"]} for c in caps],
            indent=2,
            ensure_ascii=False,
        ),
        encoding="utf-8",
    )

    POP = [0.85, 0.95, 1.04, 1.06, 1.0]
    cache: dict[tuple, bytes] = {}
    blank = Image.new("RGBA", (W, H), (0, 0, 0, 0)).tobytes()

    # Map frame -> active caption quickly
    frame_map: list[tuple[int, float] | None] = [None] * total_frames
    for ci, c in enumerate(caps):
        for f in range(max(0, c["f0"]), min(total_frames, c["f1"])):
            df = f - c["f0"]
            sc = POP[df] if df < len(POP) else 1.0
            frame_map[f] = (ci, sc)

    enc = [
        "ffmpeg", "-y", "-v", "error",
        "-f", "rawvideo", "-pix_fmt", "rgba",
        "-s", f"{W}x{H}", "-r", str(fps), "-i", "-",
    ]
    alpha_proc = subprocess.Popen(
        enc + ["-c:v", "prores_ks", "-profile:v", "4444", "-pix_fmt", "yuva444p10le", str(outdir / "captions_alpha.mov")],
        stdin=subprocess.PIPE,
    )
    green_proc = subprocess.Popen(
        enc + [
            "-filter_complex", f"color=0x00FF00:s={W}x{H}:r={fps}[g];[g][0:v]overlay=format=auto:shortest=1",
            "-c:v", "libx264", "-crf", "10", "-pix_fmt", "yuv444p", str(outdir / "captions_green.mp4"),
        ],
        stdin=subprocess.PIPE,
    )
    assert alpha_proc.stdin and green_proc.stdin
    for f in range(total_frames):
        item = frame_map[f]
        if item is None:
            buf = blank
        else:
            ci, sc = item
            key = (ci, sc)
            if key not in cache:
                cache[key] = draw_caption(caps[ci], sc).tobytes()
            buf = cache[key]
        alpha_proc.stdin.write(buf)
        green_proc.stdin.write(buf)

    alpha_proc.stdin.close()
    green_proc.stdin.close()
    alpha_proc.wait()
    green_proc.wait()
    print(f"DONE captions -> {outdir / 'captions_alpha.mov'} & captions_green.mp4")


if __name__ == "__main__":
    main()
