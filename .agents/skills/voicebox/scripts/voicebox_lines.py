"""
Generate dialogue lines with a running local Voicebox app and drop them into a reel project's
`story/voice/custom/line_XX.wav` override slots (used by generate_voice.py).

Example:
  py voicebox_lines.py --project "Berak dicelana" --script script.json \
     --map riko=Riko,bagas=Bagas,siti=Siti [--dry-run] [--only 0,3,5]

The spoken language is the one set on each Voicebox profile (no 'id'; create the profiles as 'ms' for Indonesian).
"""
import argparse
import json
import sys
import urllib.error
import urllib.request
from pathlib import Path

BASE = "http://127.0.0.1:17493"


def http(method: str, path: str, body: dict | None = None, timeout: float = 600.0) -> bytes:
    data = json.dumps(body).encode("utf-8") if body is not None else None
    req = urllib.request.Request(BASE + path, data=data, method=method)
    req.add_header("Content-Type", "application/json")
    req.add_header("X-Voicebox-Client-Id", "antigravity-reels")
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--project", required=True, help="Reel project folder, relative to the workspace root or absolute")
    ap.add_argument("--script", default="script.json")
    ap.add_argument("--map", required=True, help="speaker=VoiceboxProfile,... (unmapped speakers are left alone)")
    ap.add_argument("--model", default="tts-1", help="tts-1 = the profile's engine, or e.g. chatterbox / kokoro / qwen")
    ap.add_argument("--speed", type=float, default=1.0)
    ap.add_argument("--only", default="", help="comma-separated line ids to (re)generate")
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()

    root = Path(__file__).resolve().parents[4]  # workspace root (…/.agents/skills/voicebox/scripts)
    proj = Path(a.project) if Path(a.project).is_absolute() else root / a.project
    cfg = json.loads((proj / a.script).read_text(encoding="utf-8"))
    mapping = dict(kv.split("=", 1) for kv in a.map.split(",") if "=" in kv)
    only = {int(x) for x in a.only.split(",") if x.strip()}
    out_dir = proj / "story" / "voice" / "custom"

    try:
        health = json.loads(http("GET", "/health", timeout=5))
    except (urllib.error.URLError, OSError) as exc:
        print(f"Voicebox is not reachable at {BASE} ({exc}). Open the Voicebox app first.", file=sys.stderr)
        return 2
    print("Voicebox:", health.get("status", health))

    voices = json.loads(http("GET", "/v1/audio/voices", timeout=15)).get("data", [])
    names = {v.get("name", "").lower() for v in voices} | {str(v.get("id", "")).lower() for v in voices}
    missing = [p for p in mapping.values() if p.lower() not in names]
    if missing:
        print(f"Unknown Voicebox voices: {missing}. Available: {sorted(v.get('name') for v in voices)}", file=sys.stderr)
        return 3

    todo = [l for l in cfg["lines"] if l["speaker"] in mapping and (not only or int(l["id"]) in only)]
    for line in todo:
        lid = int(line["id"])
        text = " ".join(c["spoken"] for c in line["actingClauses"]) if line.get("actingClauses") else line["text"]
        dst = out_dir / f"line_{lid:02d}.wav"
        print(f"L{lid:02d} {line['speaker']:7s} -> {mapping[line['speaker']]:10s} | {text[:60]}")
        if a.dry_run:
            continue
        body = {"model": a.model, "voice": mapping[line["speaker"]], "input": text,
                "response_format": "wav", "speed": a.speed}
        try:
            audio = http("POST", "/v1/audio/speech", body)
        except urllib.error.HTTPError as exc:
            print(f"  failed: {exc.code} {exc.read().decode('utf-8', 'replace')[:300]}", file=sys.stderr)
            return 4
        out_dir.mkdir(parents=True, exist_ok=True)
        dst.write_bytes(audio)
        print(f"  wrote {dst} ({len(audio) // 1024} KB)")

    print(f"Done: {len(todo)} line(s). Next: py scripts/generate_voice.py --lock-timeline in {proj}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
