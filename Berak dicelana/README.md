# Tragedi Bangku Belakang — Roblox-Style 3D Vertical Animation (FINAL / ACC)

Proyek animasi vertikal 9:16 (`1080 × 1920`, `30 fps`, `53.6 detik` / `1.608 frame`) berbasis kode (**Three.js + Remotion + FFmpeg + Python**) menggunakan workflow skill **`roblox-reels`**.

## Daftar Video Hasil Akhir (Siap Pakai)
- **`output_suara_anak_sd.mp4`** (`output.mp4`) — Naskah PRD asli dengan **suara anak-anak SD** (Bagas, Riko, Siti) + **suara dewasa Bu Rina** + SFX + musik latar + subtitle *Shorts-safe*.
- **`output_dialog_baru.mp4`** — Versi **dialog komedi baru** dengan **suara anak-anak SD** (Bagas, Riko, Siti) + **suara Bu Rina yang lama** + SFX + musik latar + subtitle *Shorts-safe*.
- **`out/final/clean.mp4`** & **`out/final_v2/clean.mp4`** — Versi bersih tanpa subtitle untuk masing-masing naskah.
- **`out/captions/captions_green.mp4`** & **`out/captions_v2/captions_green.mp4`** — Klip subtitle *green screen* terpisah.

## Struktur Folder
```text
Berak dicelana/
├── output_suara_anak_sd.mp4    # Video Final 1: Naskah PRD + suara anak SD & Bu Rina
├── output_dialog_baru.mp4      # Video Final 2: Naskah Dialog Baru + suara anak SD & Bu Rina lama
├── output.mp4                  # Salinan utama siap unggah
├── script.json                 # Konfigurasi naskah PRD + profil vokal anak SD & akting per-klausa
├── script_dialog_baru.json     # Konfigurasi naskah dialog komedi baru
├── package.json                # Skrip perintah preview browser & build video
├── stills.mjs                  # Helper render still frames cepat
├── src/
│   ├── index.ts                # Entry point Remotion
│   ├── Root.tsx                # Komposisi vertikal ClassroomReel (1080x1920 @ 30fps)
│   └── classroom/
│       ├── kit.ts              # Material toon 3-step, outline tinta hitam, & stiker komik
│       ├── chars.ts            # Karakter blocky 6-bagian gaya Roblox + 11 ekspresi wajah
│       ├── world.ts            # Ruang kelas 3D (papan tulis, sunbeams, pintu, kabut bau hijau, tetesan cokelat)
│       ├── story.ts            # Director kamera, snap-zoom, flip-kick, & koreografi per-kata
│       └── ClassroomReel.tsx   # Komponen ThreeCanvas Remotion
└── scripts/
    ├── generate_voice.py       # Sintesis suara anak SD (formant + pitch) & akting klausa alami
    ├── mix_audio.py            # Sintesis SFX (stomach_growl, vine_boom, cricket_chirp, panic_running) + BGM (-14 LUFS)
    ├── make_captions.py        # Generator takarir aman zona YouTube Shorts (alpha MOV + green screen MP4)
    ├── build_all.py            # Pipeline build penuh dari awal -> output.mp4
    └── build_variant.py        # Pipeline cepat untuk membuat variasi dialog baru di atas frame 3D yang sudah ada
```

## Perintah Cepat
- **Preview interaktif di browser:** `npm run preview`
- **Build penuh dari awal:** `npm run build`
- **Buat variasi dialog baru tanpa render ulang 3D:** `py scripts/build_variant.py script_dialog_baru.json output_dialog_baru.mp4 v2`
