---
name: voicebox
description: Generate character voices, clone a voice from a short clip, design a voice from a text description, or transcribe audio using a local Voicebox install (jamiepine/voicebox, the open-source local ElevenLabs alternative) over its REST, OpenAI-compatible or MCP API on http://127.0.0.1:17493. Use when the user asks for Voicebox, voice cloning, a cloned/designed voice for a character, "suara kloning", replacing TTS lines in a reel with Voicebox voices, or transcribing audio with Voicebox.
---

# Voicebox (local voice studio)

Voicebox is a desktop app (Tauri + FastAPI) that runs TTS, voice cloning, voice design and Whisper STT locally. This skill does not contain the app; it teaches how to drive an installed, running copy.

## 1. Check it is running first
```powershell
Invoke-RestMethod http://127.0.0.1:17493/health
```
If that fails, the app is not open (the backend only listens while the desktop app runs) or not installed. Tell the user; do not try to start or bypass it.
- Install (Windows): MSI from https://voicebox.sh/download/windows (CPU build; CUDA backend downloads in-app on NVIDIA).
- After installing, open **Models** in the app and download at least one TTS model (Chatterbox Multilingual for non-English, Kokoro for fast CPU presets) and Whisper Turbo for transcription.

## 2. Language limits (important for this workspace)
TTS profile languages: `zh en ja ko de fr ru pt es it he ar da el fi hi ms nl no pl sv sw tr`.
**Indonesian (`id`) is not on the list.** The spoken language is set on the voice profile, not per request. For Indonesian dialogue create the profile with language `ms` (Malay, closest) and use Chatterbox Multilingual, ideally cloned from an Indonesian speaker's clip. Always tell the user about this limit and let them judge the accent.

## 3. Core calls
| Task | Call |
|---|---|
| Health / readiness | `GET /health`, `GET /.well-known/voicebox` |
| List voices | `GET /v1/audio/voices` (profiles + presets like `kokoro:af_heart`) |
| Speak to a file (OpenAI-compatible) | `POST /v1/audio/speech` `{"model":"tts-1","voice":"<profile name or id>","input":"...","response_format":"wav","speed":1.0,"instructions":"..."}` |
| Create profile | `POST /profiles`, then `POST /profiles/{id}/samples` with a 2-30 s clip |
| Design voice from text | MCP `voicebox_design_voice` or `POST /profiles/design/describe` (needs Qwen VoiceDesign model) |
| Transcribe | `POST /v1/audio/transcriptions` (multipart `file`, `model=whisper-1`) |

No API key; any `Authorization` value is ignored. `model` must already be downloaded or you get `model_not_downloaded`.

Full reference: [references/mcp-and-api.md](references/mcp-and-api.md), tool list: [references/mcp-tools.md](references/mcp-tools.md).

## 4. Feed voices into a reel in this workspace
`Berak dicelana/scripts/generate_voice.py` already prefers `story/voice/custom/line_XX.wav` over its own TTS. Use the bridge script to fill those slots from Voicebox:
```powershell
py .agents/skills/voicebox/scripts/voicebox_lines.py --project "Berak dicelana" --script script.json --map riko=Riko,bagas=Bagas,siti=Siti --dry-run
py .agents/skills/voicebox/scripts/voicebox_lines.py --project "Berak dicelana" --script script.json --map riko=Riko,bagas=Bagas,siti=Siti
```
- `--map speaker=VoiceboxProfile` picks which characters get Voicebox voices; unmapped speakers (e.g. `burina`) keep their current voice.
- Then rebuild timing/audio: `py scripts/generate_voice.py --lock-timeline`, `py scripts/mix_audio.py`, `py scripts/make_captions.py`, and re-mux (see the project README). For a dialogue variant use `scripts/build_variant.py`.
- Listen to at least one line per character before re-rendering the whole video.

## 5. Optional: MCP tools for the agent
Voicebox serves MCP over Streamable HTTP at `http://127.0.0.1:17493/mcp`. To expose `voicebox_speak`, `voicebox_clone_voice`, etc. as agent tools, add to `~/.gemini/config/mcp_config.json` (only with the user's OK, and only once the app is installed, or the server shows as failed):
```json
{ "mcpServers": { "voicebox": { "url": "http://127.0.0.1:17493/mcp" } } }
```

## 6. Consent
Only clone voices the user owns or has permission to use. Do not clone a real person's voice from found media.

## Upstream developer skills
`references/upstream-dev-skills/` holds the Voicebox repo's own contributor skills (add a TTS engine, release notes, version bump, PR triage). They are for working on the Voicebox source code, not for using it; read them only if the user is developing Voicebox itself.
