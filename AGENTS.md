# PRD: PARANOIDCLICKS — MULTI-USER BAND METRONOME & STAGE HUB

## 1. OVERVIEW & TARGET
**ParanoidClicks** adalah aplikasi metronom *multi-user* berpresisi tinggi (*sample-accurate*) untuk latihan band dan *live stage performance*.
- **Platform Utama:** Android (`aarch64-linux-android` & `armv7-linux-androideabi`), serta Windows desktop untuk pengujian cepat.
- **Arsitektur Hybrid:**
  - **Rust Core (`rust_core/`):** *Real-time audio synthesizer* (click), pemutar *backing track* & *voice cue*, *clock synchronization* antar-perangkat, dan *MIDI clock*.
  - **Flutter UI (`lib/`):** Antarmuka panggung (*live stage mode*), *setlist manager*, penyimpanan lokal, *wakelock*, dan *file picker*.

## 2. FITUR INTI (MVP v1.0)
### A. Sample-Accurate Metronome Engine (Rust)
- Rentang BPM: `30.0` – `300.0` (mendukung desimal seperti `128.5` BPM).
- *Time Signatures*: Standar (`4/4`, `3/4`, `2/4`, `6/8`) maupun *odd meter* (`5/4`, `7/8`, `9/8`, `11/8`).
- *Subdivisions*: Quarter, Eighth, Triplet, Sixteenth, Dotted Eighth.
- *Accent Pattern*: Tiap ketukan dalam satu birama dapat diatur level aksennya (`Accent / High`, `Normal / Mid`, `Sub / Low`, `Mute`).
- *Tap Tempo*: Menghitung rata-rata interval 4–8 ketukan terakhir secara responsif.

### B. Multi-User Sync Engine (LAN Utama + Remote Sekunder)
- **Mode LAN / Hotspot Wi-Fi (Prioritas Panggung):**
  - *Discovery*: UDP Broadcast di port `45454` agar HP anggota band langsung mendeteksi *Host* tanpa mengetik IP manual.
  - *Transport*: WebSocket lokal di port `45455` untuk komunikasi *state* (Play, Stop, BPM, Time Signature, Active Song).
  - *Clock Offset Estimation (NTP-lite)*: *Follower* mengirim `Ping(t1)`, *Host* membalas `Pong(t1, t2, t3)`, *Follower* menerima pada `t4`. Offset dihitung dari sampel dengan *Round-Trip Time* (RTT) terendah.
  - *Scheduled Start*: Saat *Host* menekan *Play*, *Host* mengirim perintah `START_AT(host_timestamp + 150ms)` sehingga semua perangkat mulai serentak.
- **Mode Remote (Internet):**
  - Opsi input manual alamat `ws://` atau `wss://` relay server untuk latihan jarak jauh.

### C. Song Library & Setlist Manager
- **Data Lagu:** `id`, `title`, `bpm`, `numerator`, `denominator`, `subdivision`, `accent_pattern`, `count_in_bars`, `audio_path` (opsional), `pan_mode`, `notes`.
- **Setlist:** Mengelompokkan lagu ke urutan pertunjukan, dilengkapi tombol raksasa **PREV SONG** dan **NEXT SONG** yang otomatis menyinkronkan parameter lagu ke semua *Follower*.

### D. Backing Track, Voice Cue & Split Panning
- Pemutaran file audio lokal (`WAV`, `OGG`, `MP3`) yang di-decode lewat `symphonia` dan diumpankan ke *audio callback* Rust melalui *lock-free ring buffer*.
- **Clock-Locked:** Posisi sampel audio terikat langsung pada penghitung sampel metronom Rust (nol *drift*).
- **Split Panning (Output Mono-Split):**
  - Mode Stereo Normal: Click + Track di L & R.
  - Mode Live FOH: **Click + Cue hanya di Channel Kiri (L)** untuk *in-ear* band, **Backing Track hanya di Channel Kanan (R)** untuk dikirim ke *mixer* FOH.

### E. MIDI Sync (Out/In)
- Mengirim sinyal `MIDI Timing Clock` (24 PPQN), `MIDI Start` (`0xFA`), dan `MIDI Stop` (`0xFC`) melalui USB-OTG MIDI atau Bluetooth MIDI.
- Mendukung pengiriman/penerimaan *Program Change* untuk mengganti *preset* efek gitar/synth otomatis saat berpindah lagu di *setlist*.

## 3. CATATAN BUILD
- Perintah `cargo ndk` v4 tidak memakai flag `-p 24`. Dari folder `rust_core/`, jalankan:
  `ANDROID_NDK_HOME='D:\Android\Sdk\ndk\30.0.16248370' cargo ndk -t arm64-v8a -t armeabi-v7a -o ../android/app/src/main/jniLibs build --release`
- `rust_core/build.rs` sudah me-link C++ runtime secara statis untuk target Android (Oboe butuh C++ runtime): `libc++_static.a` + `libc++abi.a` dari `sysroot/usr/lib/<triple>` di NDK, plus `-Wl,--allow-multiple-definition` karena `libc.a` NDK 30 juga mendefinisikan `rust_eh_personality`. Jangan menaruh `libc++_shared.so` di `jniLibs`.
- Jangan gunakan Docker.
