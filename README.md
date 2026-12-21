# Downhill Nusantara

Game balap sepeda 3D satu pemain melawan lima lawan komputer. Buka [Downhill.html](./Downhill.html) langsung di browser yang mendukung WebGL 2 untuk bermain tanpa server atau internet. Untuk HP, gunakan situs yang disajikan lewat jaringan Wi-Fi yang sama. Waktu terbaik, level, warna, dan pengaturan disimpan di browser masing-masing.

## Menjalankan dari source

Gunakan Node.js 24 dan jalankan perintah berikut dari folder proyek.

```sh
npm ci
npm run dev
```

Buka alamat lokal yang ditampilkan Vite (port bawaan proyek 5176). Di HP gunakan alamat jaringan komputer yang tampil di terminal. Akses jaringan tergantung pengaturan Wi-Fi dan firewall.

- `npm run build` menghasilkan versi situs statis dalam `dist/`. Salin seluruh folder saat hosting.
- `npm run offline` membangun ulang `Downhill.html` lengkap dengan tekstur, font, model, dan relief.
- `npm test` menguji simulasi ketiga arena, kontrol, kontak ban, pendaratan, item, dan serangan.
- `npm run test:touch` menguji versi offline dengan emulasi layar sentuh di Chromium melalui Playwright. Tentukan lokasi Chromium dengan variabel lingkungan `CHROME` bila browser Playwright belum terpasang.

## Kontrol

| Aksi | Keyboard |
|---|---|
| Belok | A / D atau ← / → |
| Sprint dan rem | W / S atau ↑ / ↓ |
| Lompat | Spasi |
| Tendang lawan di dekatmu | J |
| Lempar batu ke lawan terdekat di depan | K |
| Trik udara | L |
| 360° atau backflip | A + L atau D + L saat di udara |
| Jeda | Esc atau P |

Sepeda menggelinding otomatis. Rem sebelum tikungan tajam dan sejajarkan laju sepeda sebelum keluar dari ramp. Di udara arah gerak tetap mengikuti momentum saat lepas landas. Tekan trik berikutnya setelah trik pertama selesai untuk membuat kombo. Selesaikan gerakan sebelum ban menyentuh tanah. Di HP gunakan tombol sentuh dan coba mode lanskap. Pilih grafis ringan untuk mengurangi beban perangkat.

Petir mengisi energi, batu memberi dua lemparan, perisai menahan satu serangan, dan panah merah menambah kecepatan sesaat. Menghindari kayu dan batu besar mempertahankan momentum. Warna pilihan di garasi juga dipakai untuk jersey.

## Arena dan simulasi

| Arena | Panjang permainan | Wilayah |
|---|---|---|
| Bromo | 2,4 km | Jawa Timur |
| Merapi | 3,0 km | Jawa Tengah |
| Rinjani | 3,6 km | Lombok |

Relief jauh memakai [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) dari AWS, diakses pada 21 Desember 2026. Data elevasi SRTM dan GMTED2010 disediakan oleh USGS, ETOPO1 oleh NOAA. [Atribusi sumber](https://github.com/tilezen/joerd/blob/master/docs/attribution.md). Sampling grid 361 × 321 per arena menggunakan proyeksi lokal di [tools/terrain.mjs](./tools/terrain.mjs). Untuk mengulang proses, tempatkan tile Skadi HGT S08E110, S08E112, S08E113, S09E112, S09E113, S09E116 yang sudah diekstrak di folder .cache lalu jalankan `node tools/terrain.mjs --bake`.

Skala vertikal, letak panorama terhadap kamera, vegetasi dan warna permukaan disesuaikan untuk permainan. Trek, tikungan, ramp, dan pos balap dirancang khusus. Panjang lintasan memakai koordinat progres dalam game. Ini bukan peta navigasi. Fisika memakai model lintasan dengan gaya gravitasi, hambatan udara, tahanan gelinding, batas traksi bersama saat membelok dan mengerem, peredam pegas, serta gerak balistik. Ada bantuan mengikuti tikungan dan batas sisi jalan. Kontak ban dan tubuh disederhanakan untuk perangkat mobile.

## Kredit aset

- MTB full suspension dan rig komponen bergerak memakai [Mountain Bicycle](https://tevy.dev/models/mountain-bicycle) v1 dari tevy, CC0. Model detail untuk pemain dan garasi, model lebih ringan untuk lawan. Karakter, rig sendi, pakaian, helm dan gerak trik dibuat dalam [src/models.js](./src/models.js).
- Pohon dan rumput memakai [Norway Spruce](https://tevy.dev/models/norway-spruce), [Scots Pine](https://tevy.dev/models/scots-pine), [Wild Grass Clump](https://tevy.dev/models/grass-clump), dan [Thatching Grass Tussock](https://tevy.dev/models/thatching-grass-tussock) dari tevy, CC0.
- Material dan panorama langit memakai aset [Poly Haven](https://polyhaven.com/license) CC0. Brown Mud Dry, Forest Ground 04, Grass Path 3, Rocky Terrain 02, Mossy Rock, Kloppenheim 06 dan Qwantani Sunset. Tekstur ini memberi detail visual dan bukan foto permukaan tiap lokasi di Indonesia.
- Ilustrasi pilihan arena, gambar menu, dan tekstur jersey dibuat dengan ImageGen. Adegan balap dirender dalam 3D menggunakan Three.js. Font dari Fontsource.
