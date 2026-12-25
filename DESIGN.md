# DESIGN.MD — PARANOIDCLICKS INDUSTRIAL STAGE UI

## 1. FILOSOFI VISUAL
Terinspirasi dari perangkat keras audio panggung, *rackmount synthesizer*, dan pedal efek digital. Dirancang untuk visibilitas maksimal di panggung gelap maupun cahaya sorot dengan target sentuh besar agar mudah ditekan saat memegang instrumen.

## 2. PALET WARNA (HIGH CONTRAST DARK)
- **Background Utama:** `#0D0D0E` (Matte Obsidian)
- **Surface / Card:** `#161618` (Dark Anodized Aluminum)
- **Elevated Surface / Control:** `#222226`
- **Border / Divider:** `#2E2E34` (1px hairline border tegas)
- **Primary Accent (Downbeat / Active / Play):** `#FF3B00` (Signal Orange)
- **Secondary Accent (Sync Connected / Beat Pulse):** `#F5F5F5` (Stark White)
- **Subdivision / Dim Beat:** `#4A4A52`
- **Status OK (Low Latency <15ms):** `#00E676`
- **Status Warning / Stop:** `#FF1744`

## 3. TIPOGRAFI & SPESIFIKASI LAYAR
- **Angka Utama (BPM, Nomor Ketukan):** Wajib menggunakan `fontFeatures: [FontFeature.tabularFigures()]`.
- **Live Stage Screen:**
  - **Atas:** Nama lagu aktif + tombol `PREV` & `NEXT` (tinggi minimal 52dp).
  - **Visual Beat Bar:** Kotak indikator ketukan horizontal lebar penuh. Ketukan ke-1 menyala `#FF3B00`, ketukan biasa `#F5F5F5`.
  - **BPM & Tap Tempo:** Angka BPM besar (48sp+) dengan tombol `-`, `+`, dan tombol `TAP` lebar.
  - **Mini Mixer:** Slider tebal untuk `CLICK VOL`, `TRACK VOL`, dan sakelar `SPLIT PAN (L: CLICK / R: TRACK)`.
  - **Transport Bawah:** Tombol `START / STOP` raksasa (tinggi minimal 72dp, lebar penuh).
