"""Combine rendered still JPEGs into a numbered contact sheet for visual inspection."""
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

out_path = Path(sys.argv[1])
imgs = sorted(Path(p) for p in sys.argv[2:])
if not imgs:
    raise SystemExit("No still images passed")

cols = min(5, len(imgs))
rows = (len(imgs) + cols - 1) // cols
sample = Image.open(imgs[0])
tw, th = 270, 480
sheet = Image.new("RGB", (cols * tw, rows * th), (16, 16, 20))
draw = ImageDraw.Draw(sheet)
try:
    font = ImageFont.truetype(r"C:\Windows\Fonts\arialbd.ttf", 22)
except Exception:
    font = ImageFont.load_default()

for idx, p in enumerate(imgs):
    im = Image.open(p).convert("RGB").resize((tw, th), Image.Resampling.LANCZOS)
    x = (idx % cols) * tw
    y = (idx // cols) * th
    sheet.paste(im, (x, y))
    label = p.stem.split("_")[-1]
    draw.rectangle([x + 6, y + 6, x + 92, y + 36], fill=(0, 0, 0))
    draw.text((x + 12, y + 9), f"f{label}", fill=(255, 210, 31), font=font)

out_path.parent.mkdir(parents=True, exist_ok=True)
sheet.save(out_path, quality=90)
print(f"Saved contact sheet: {out_path} ({len(imgs)} frames, {cols}x{rows})")
