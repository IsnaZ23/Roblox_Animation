# PRD: Programmatic 3D Vertical Animation — "Tragedi Bangku Belakang"

## 1. Tujuan Proyek
Bangun sebuah proyek animasi video vertikal berbasis kode (*programmatic video / motion graphics*) bergaya karakter **2D stickman / kartun datar di dalam dunia 3D sinematik** (mirip gaya *Stickman 3D Sinematik* menggunakan **Three.js** / **Remotion** + **FFmpeg** atau *stack* yang didukung lingkungan ini). Video ini menceritakan komedi kelas pendek berjudul **"Tragedi Bangku Belakang"**.

## 2. Spesifikasi Teknis & Visual
- **Rasio Aspek:** 9:16 Vertikal (1080 × 1920 piksel).
- **Durasi Target:** ± 45–60 detik (30 fps).
- **Gaya Visual:**
  - **Lingkungan 3D:** Ruang kelas sekolah bergaya *low-poly* / *cel-shaded* dengan papan tulis hijau, deretan meja dan kursi kayu, jendela dengan cahaya matahari miring (*volumetric lighting*), serta pintu depan dan belakang.
  - **Karakter:** *Billboard* 2D bergaya garis tinta tebal (kepala bulat putih dengan ekspresi wajah yang berubah-ubah sesuai dialog: tegang, berkeringat, jijik, melotot, panik, dan pasrah).
  - **Efek Khusus:** Efek suara visual berupa teks mengambang (`KRUK... KROOOK...`), kepulan asap hijau tipis di sekitar bangku belakang sebagai penanda bau, serta tetesan cairan cokelat di bawah kursi Riko.
- **Tipografi & Takarir (*Subtitle*):**
  - Takarir otomatis per kata atau per frasa di bagian bawah layar dengan kontras tinggi (teks putih/kuning, garis tepi hitam tebal) agar mudah dibaca di layar ponsel.

## 3. Daftar Pemeran & Penempatan Posisi
1. **Riko (Tokoh Utama/Korban):** Duduk di bangku paling belakang sebelah kanan. Ekspresi awal: kaku, pucat, berkeringat dingin.
2. **Bagas (Teman Sebangku):** Duduk di sebelah kiri Riko. Ekspresi: melotot, mengendus udara, menutup hidung dengan baju, panik.
3. **Siti (Ketua Kelas):** Duduk di bangku depan mereka. Ekspresi: menoleh dengan wajah jijik, menunjuk, berlari keluar.
4. **Bu Rina (Guru):** Berdiri di depan papan tulis sambil memegang spidol. Ekspresi: bingung, kaget, mundur ke dekat pintu.

## 4. Alur Adegan (*Storyboard*), Kamera, dan Naskah Dialog

### Adegan 1: Pembukaan (00:00 – 00:08)
- **Kamera:** *Wide shot* dari depan kelas bergerak perlahan (*slow push-in*) ke arah bangku belakang tempat Riko duduk.
- **Visual:** Suasana kelas tenang. Bu Rina menulis di papan tulis. Riko duduk mematung dengan tetesan keringat dingin. Muncul teks visual **"KRUK... KROOOK..."** bergetar di atas perut Riko.
- **Audio/Dialog:**
  - **Bagas:** *(berbisik sambil melirik Riko)* "Rik, suara apa itu, anjing? Perut lu apa mesin diesel?"
  - **Riko:** *(suara gemetar)* "Diam lu, Gas. Jangan banyak ngomong, nanti gue keluar."

### Adegan 2: Konflik & Penemuan (00:08 – 00:22)
- **Kamera:** *Snap zoom* bergantian antara wajah Bagas yang mengendus udara, lalu *tilt down* tajam ke bawah kursi Riko.
- **Visual:** Muncul partikel kabut tipis kehijauan di belakang. Tetesan cokelat jatuh perlahan di kaki kursi Riko.
- **Audio/Dialog:**
  - **Bagas:** "Eh, babi... bau apa ini, anjir? Kok bau bangkai tikus campur petai busuk?"
  - **Bagas:** *(berbisik panik)* "Goblok! Riko! Itu apaan yang netes cokelat di kaki kursi lu, bangsat?!"
  - **Riko:** *(wajah memerah)* "Itu... itu kopi susu gue tumpah, Gas! Sumpah, kopi susu!"
  - **Bagas:** *(menutup hidung)* "Kopi susu mata lu peyang! Kopi susu mana yang baunya bikin paru-paru gue rusak, tolol! Lu berak di celana, ya?!"

### Adegan 3: Eskalasi Satu Kelas (00:22 – 00:35)
- **Kamera:** *Quick pan* ke arah Siti yang menoleh ke belakang, lalu *medium shot* ke arah Bu Rina di depan kelas.
- **Visual:** Siti menutup hidung. Kabut hijau makin meluas ke tengah kelas.
- **Audio/Dialog:**
  - **Siti:** "Heh, Riko! Bangsat, bau banget anjir! Lu habis makan apa semalam? Sampai ke depan baunya, goblok!"
  - **Bu Rina:** *(berbalik dari papan tulis)* "Ada apa ribut-ribut di belakang? Kenapa kalian pada menutup hidung?"
  - **Bagas:** *(berdiri dan melompat menjauh)* "Bu! Riko berak di celana, Bu! Dia bikin senjata biologis di kelas!"

### Adegan 4: Klimaks & Penutup (00:35 – 00:50)
- **Kamera:** *Dramatic zoom-in* ke Riko yang berdiri, lalu *wide shot* kekacauan kelas. Penutup: *tracking shot* mengikuti Riko berjalan ke pintu belakang.
- **Visual:** Saat Riko berdiri, cairan cokelat jatuh ke lantai. Siti dan karakter latar lainnya berlarian keluar pintu depan dengan gerakan *ragdoll*/panik.
- **Audio/Dialog:**
  - **Riko:** *(berdiri panik)* "Fitnah, Bu! Bagas bacotnya emang kayak sampah! Saya cuma... cuma sakit perut sedikit, terus..."
  - **Siti:** *(berlari keluar kelas)* "Gila, parah banget anjir! Gue pindah sekolah aja dah!"
  - **Bu Rina:** *(mundur ke dekat pintu sambil menutup hidung)* "Astaghfirullah, Riko... cepat kamu jalan ke kamar mandi lewat pintu belakang! Jangan sampai ada yang jatuh lagi!"
  - **Riko:** *(berjalan mengangkang seperti bebek, wajah pasrah)* "Iya, Bu... maafin saya. Sialan, gara-gara seblak level sepuluh kemarin ini mah."

## 5. Arahan Suara (*Audio Cues*)
- Siapkan penanda *timeline* (*cue markers*) untuk efek suara berikut:
  1. `stomach_growl` pada adegan 1 (suara perut keroncongan nyaring).
  2. `vine_boom` setiap kali kamera melakukan *snap zoom* pada kata kasar atau saat cairan cokelat terlihat.
  3. `cricket_chirp` sejenak sebelum Bagas berteriak ke Bu Rina.
  4. `panic_running` saat siswa berlarian keluar kelas.
- Jika fitur TTS belum diaktifkan, buatkan *placeholder* file audio dan sistem sinkronisasi takarir berbasis durasi teks (*estimated reading duration*) yang mudah diganti dengan rekaman suara asli nantinya.

## 6. Kriteria Keluaran (*Deliverables*)
1. Struktur folder proyek yang rapi (memisahkan logika adegan 3D, karakter 2D SVG/Canvas, data naskah JSON, dan *renderer*).
2. Satu berkas konfigurasi naskah (`script.json`) sehingga dialog, durasi tiap baris, serta warna teks takarir mudah diubah tanpa menyentuh kode 3D.
3. Skrip perintah untuk menjalankan *preview* langsung di peramban dan perintah *render* ke berkas video akhir (`output.mp4`).