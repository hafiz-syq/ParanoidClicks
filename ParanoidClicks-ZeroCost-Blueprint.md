# ParanoidClicks — Zero-Cost Full-Stack Blueprint & AI Coding Prompt

> **Target:** 100% Free Deployment (Vercel + Neon Postgres Free Tier), Cross-Platform Web App, Ultra-Clean Minimalist Code, & Bespoke Non-AI Aesthetic.

---

## 1. Instruksi Sistem & Persona untuk AI Coding Assistant

Salin seluruh dokumen ini ke AI *coding assistant* Anda (Cursor, Windsurf, Claude Code, atau v0). Dokumen ini menginstruksikan AI untuk menerapkan prinsip **Ponytail Architecture** (kode super ringkas, zero-bloat, modular, tanpa library berat yang tidak perlu) dan standar **Awesome Design (`DESIGN.md`)** agar antarmuka terlihat seperti instrumen musik/hardware boutique (mirip Teenage Engineering / Ableton), bukan tampilan generik buatan AI.

---

## 2. 100% Free Tech Stack (Zero-Cost Architecture)

Semua layanan di bawah ini memiliki **Free Tier permanen (tanpa kartu kredit)** dan sangat cepat untuk sinkronisasi real-time:

| Layer | Teknologi Pilihan | Alasan & Kuota Gratis |
| :--- | :--- | :--- |
| **Frontend Framework** | **Vite + React + TypeScript** | Build super cepat, ukuran bundle sangat kecil, 100% kompatibel dengan Vercel Free Tier. |
| **Styling** | **Tailwind CSS** | Zero-runtime CSS. Menggunakan custom theme palette (Industrial Hardware / Swiss Grid). |
| **Audio Engine** | **Native Web Audio API + Inline Web Worker** | 100% gratis, bawaan browser, zero-latency oscillator synthesis (tanpa file MP3/WAV). |
| **State Sync** | **Neon Postgres + Vercel Edge Function (`api/room.ts`)** | Satu tabel `rooms` (JSONB). Edge Function stateless membaca/menulis sesi; klien polling ~400 ms + estimasi clock offset ala NTP. Gratis 0,5 GB storage tanpa kartu kredit. |
| **QR Code & Icons** | **`qrcode.react` + `lucide-react` (atau SVG inline)** | Ringan, tree-shakeable, tanpa aset eksternal. |
| **Hosting & Deployment** | **Vercel (Hobby / Free Tier)** | Gratis selamanya untuk proyek personal/open-source dengan auto-deploy dari GitHub & HTTPS otomatis (wajib untuk Web Audio & Wake Lock). |

> **Arsitektur Sync yang Dipakai:** Frontend Vercel tetap statis, dan sinkronisasi lewat **Edge Function** `POST/GET /api/room?room=CODE` (Neon menyimpan sesi terakhir + `version`). Tanpa `DATABASE_URL`, aplikasi jatuh ke **`LOCAL BUS`** (BroadcastChannel antar tab) dengan peringatan permanen di header. Aplikasi tidak memakai WebSocket.

---

## 3. Prinsip Kode: "Ponytail Style" (Short, Crisp, Zero-Bloat)

AI **WAJIB** mengikuti aturan penulisan kode berikut:
1. **Strict Line Limit:** Maksimal **120 baris kode per file**. Jika lebih, pecah menjadi *custom hook* atau fungsi utilitas kecil.
2. **Zero External State Libraries:** Dilarang menginstal Redux, Zustand, atau MobX. Gunakan React `useState`, `useRef`, dan `useReducer` secukupnya.
3. **Inline Web Worker (Blob URL):** Jangan membuat file worker terpisah yang menyulitkan bundler Vite/Vercel. Buat Web Worker langsung dari `Blob` string di dalam satu modul audio.
4. **Pure Functions:** Pisahkan logika matematika *NTP Clock Offset* dan *Audio Scheduling* dari komponen UI React.
5. **No Boilerplate Comments:** Hapus komentar yang tidak perlu; tulis kode yang *self-documenting* dengan penamaan variabel yang presisi.

---

## 4. Standar Estetika: `DESIGN.md` (Anti-Generic AI Look)

Hindari tampilan "AI default" (seperti gradien ungu-biru, sudut terlalu membulat/rounded-3xl berlebihan, atau shadow lembut yang murahan). Terapkan desain **Tactile Hardware Synthesizer / Swiss Typographic Grid**:

### A. Palet Warna (Industrial Hardware Dark)
*   **Background Utama (Chassis):** `#0D0D0E` (Matte Carbon Black)
*   **Surface / Panel Modul:** `#161618` dengan border tegas `1px solid #2A2A2E`
*   **Teks Utama:** `#F2F2F0` (Off-White / Warm Paper)
*   **Teks Sekunder / Label Teknis:** `#7A7A82` (Monospace uppercase, `letter-spacing: 0.08em`)
*   **Aksen Utama (Downbeat / Active LED):** `#FF3B00` (International Safety Orange — seperti tombol *Record* pada alat musik analog)
*   **Aksen Beat Normal:** `#E5E5E0` (Crisp White LED)
*   **Status Sync / Connected:** `#00D06C` (Oscilloscope Phosphor Green)

### B. Tipografi & Layout
*   **Font:** `JetBrains Mono` atau `Space Mono` untuk angka BPM, ms offset, kode room, dan label teknis; `Inter` atau `Plus Jakarta Sans` untuk teks instruksi singkat.
*   **Grid System:** Gunakan garis pembatas nyata (`divide-x`, `divide-y`, `border-[#2A2A2E]`) layaknya panel *rackmount audio gear* atau *Teenage Engineering OP-1*.
*   **Tactile Controls:** Tombol harus memiliki efek tekan mekanis (`active:translate-y-[1px]`), sudut tajam atau minimal (`rounded-sm` / `2px`), dan indikator LED bulat kecil (`w-2 h-2 rounded-full`) alih-alih badge besar.
*   **Visual Beat Indicator:** Alih-alih animasi memantul yang lambat, gunakan **4 kotak LED segmen presisi** yang menyala instan (`0ms` CSS transition saat menyala, `120ms` fade-out) sesuai ketukan *AudioContext*.

---

## 5. Struktur Proyek (Ultra-Ringkas — Hanya 7 File Inti)

```text
paranoid-clicks/
├── index.html
├── package.json
├── tailwind.config.js
└── src/
    ├── main.tsx
    ├── App.tsx                 # Routing sederhana: Landing vs Room (#ID)
    ├── DESIGN.md               # Referensi token desain untuk AI
    ├── lib/
    │   ├── audioEngine.ts      # Web Audio API Oscillator + Inline Blob Web Worker
    │   ├── clockSync.ts        # Algoritma NTP Offset (Median dari 5 ping)
    │   ├── realtime.ts         # Klien /api/room (Neon Edge) + fallback LOCAL BUS
    │   └── useRoomSync.ts      # Polling sesi + median clock offset
    └── components/
        ├── LedMatrix.tsx       # 4/8/16 Step Visual LED Beat & Screen Flash
        ├── ControlDeck.tsx     # Kontrol Host (BPM, Tap Tempo, Start/Stop, Signature)
        └── LocalTuner.tsx      # Kontrol Guest/Host (Volume, Sound Type, Latency Offset ms, WakeLock)
```

---

## 6. Implementasi Kode Inti (Siap Pakai & Gratis)

### A. `src/lib/audioEngine.ts` (Synthesized Click + Inline Worker)
Menghasilkan suara klik presisi tanpa mengunduh file audio eksternal (hemat bandwidth & 0ms load time).

```typescript
export type SoundPreset = 'wood' | 'beep' | 'cowbell';

export class PrecisionMetronome {
  private ctx: AudioContext | null = null;
  private worker: Worker | null = null;
  private nextNoteTime = 0;
  private currentBeat = 0;
  private isPlaying = false;

  public bpm = 120;
  public beatsPerBar = 4;
  public subdivision = 1; // 1 = quarter, 2 = eighth
  public preset: SoundPreset = 'wood';
  public volume = 0.8;
  public latencyOffsetMs = 0;
  public onBeatVisual?: (beat: number, isDownbeat: boolean) => void;

  public unlock() {
    if (!this.ctx) {
      this.ctx = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
  }

  private triggerSound(time: number, isDownbeat: boolean, isSub: boolean) {
    if (!this.ctx || this.volume <= 0) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    const baseFreq = this.preset === 'cowbell' ? 540 : this.preset === 'wood' ? 880 : 1000;
    osc.type = this.preset === 'beep' ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(isDownbeat ? baseFreq * 1.5 : isSub ? baseFreq * 0.75 : baseFreq, time);

    const peak = (isSub ? 0.4 : 1.0) * this.volume;
    gain.gain.setValueAtTime(peak, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + 0.045);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(time);
    osc.stop(time + 0.05);
  }

  private schedule = () => {
    if (!this.ctx || !this.isPlaying) return;
    const lookahead = 0.1;
    const totalSteps = this.beatsPerBar * this.subdivision;
    const secondsPerStep = 60 / this.bpm / this.subdivision;

    while (this.nextNoteTime < this.ctx.currentTime + lookahead) {
      const stepIndex = this.currentBeat % totalSteps;
      const isDownbeat = stepIndex === 0;
      const isSub = stepIndex % this.subdivision !== 0;

      this.triggerSound(this.nextNoteTime, isDownbeat, isSub);

      if (!isSub && this.onBeatVisual) {
        const delayMs = Math.max(0, (this.nextNoteTime - this.ctx.currentTime) * 1000);
        const mainBeat = Math.floor(stepIndex / this.subdivision);
        setTimeout(() => this.onBeatVisual?.(mainBeat, isDownbeat), delayMs);
      }

      this.nextNoteTime += secondsPerStep;
      this.currentBeat++;
    }
  };

  public start(serverStartTimeMs: number, clockOffsetMs: number) {
    this.unlock();
    if (!this.ctx) return;

    const localTargetMs = serverStartTimeMs - clockOffsetMs + this.latencyOffsetMs;
    const diffSec = (localTargetMs - Date.now()) / 1000;

    this.currentBeat = 0;
    this.nextNoteTime = this.ctx.currentTime + Math.max(0.02, diffSec);
    this.isPlaying = true;

    const blob = new Blob([`setInterval(() => postMessage('tick'), 20);`], { type: 'application/javascript' });
    this.worker = new Worker(URL.createObjectURL(blob));
    this.worker.onmessage = this.schedule;
  }

  public stop() {
    this.isPlaying = false;
    this.worker?.terminate();
    this.worker = null;
  }
}
```

### B. `src/lib/clockSync.ts` (Algoritma Sinkronisasi Jam NTP)
Menghitung selisih jam antara HP/Laptop pengguna dengan server menggunakan nilai tengah (*median*) untuk membuang *network spike*.

```typescript
export function calculateMedianOffset(samples: number[]): number {
  if (samples.length === 0) return 0;
  const sorted = [...samples].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function computeSingleSample(t0: number, tServer: number, t1: number): number {
  const rtt = t1 - t0;
  return tServer - (t0 + rtt / 2);
}
```

---

## 7. Cara Setup & Deploy Gratis ke Vercel (Step-by-Step)

### Langkah 1: Inisialisasi Proyek Lokal
Jalankan perintah ini di terminal Anda:

```bash
npm create vite@latest paranoid-clicks -- --template react-ts
cd paranoid-clicks
npm install tailwindcss @tailwindcss/vite qrcode.react lucide-react
```

### Langkah 2: Setup State Sync Gratis (Neon Postgres)
1. Buat akun gratis di [neon.tech](https://neon.tech) dan salin *connection string* (`postgresql://...`).
2. Salin `.env.example` menjadi `.env` dan isi `DATABASE_URL=<connection string>`.
3. Tabel `rooms` dibuat otomatis oleh `api/room.ts` saat pertama kali dipakai; `db/schema.sql` hanya referensi manual.
4. Uji lokal: `GET http://127.0.0.1:5173/api/room?room=TEST&version=-1` harus menjawab `200`.
   `503` berarti `DATABASE_URL` kosong, `500` berarti koneksi/skema gagal (`DB ERROR` di header).

### Langkah 3: Deploy Frontend ke Vercel (Gratis)
1. Push kode `paranoid-clicks` ke repository **GitHub** Anda (boleh Private atau Public).
2. Buka [vercel.com](https://vercel.com), login dengan GitHub, klik **Add New Project**, dan pilih repo `paranoid-clicks`.
3. Masukkan Environment Variable:
   * `DATABASE_URL` = connection string Neon Anda (dipakai Edge Function `api/room.ts`, bukan variabel `VITE_*`)
4. Klik **Deploy**. Dalam 30 detik, web app Anda aktif di `https://paranoid-clicks.vercel.app` dengan SSL/HTTPS aktif (syarat wajib agar **Web Audio API** dan **Screen Wake Lock** berjalan di iOS Safari & Android Chrome).

---

## 8. Cara Menggunakan Aplikasi (Workflow di Studio / Panggung)

1. **Band Leader / Drummer (Host):**
   * Buka `paranoid-clicks.vercel.app` di laptop/tablet.
   * Klik **`INIT SESSION`** $ightarrow$ Muncul kode ruangan 4 karakter (misal: `A9X2`) dan **QR Code** ber-kontras tinggi.
   * Atur **BPM** (ketik angka, geser *dial*, atau gunakan **TAP TEMPO**) dan pilih *Time Signature* (`4/4`, `3/4`, `6/8`).
2. **Anggota Band Lainnya (Guest - iOS / Android / Laptop):**
   * Scan QR Code menggunakan kamera bawaan HP $ightarrow$ Otomatis membuka tautan room tanpa perlu install aplikasi.
   * Tekan tombol besar **`ENGAGE AUDIO SYNC`** (wajib 1x sentuhan untuk membuka kunci audio browser mobile).
   * Aplikasi melakukan 5x *ping* otomatis dalam <1 detik dan menampilkan status **`SYNCED (±2ms)`**.
3. **Kalibrasi Perangkat Individual:**
   * Jika ada anggota yang memakai *earphone Bluetooth* yang agak telat, geser **`HW OFFSET`** ke `-120ms` hingga bunyi klik di telinganya pas dengan kedipan LED visual.
4. **Mulai Bermain:**
   * Host menekan **`START`**. Server mengirim stempel waktu masa depan (`now + 300ms`). Semua perangkat di ruangan mulai berbunyi dan berkedip pada milidetik yang sama persis.

---

## 9. Prompt Perintah untuk AI Anda

> **Instruksi untuk AI:** "Baca seluruh dokumen `ParanoidClicks-ZeroCost-Blueprint.md` ini. Bangun seluruh file aplikasi di dalam folder `src/` secara lengkap, bersih, dan siap dijalankan. Patuhi batasan **Ponytail Architecture** (maksimal 120 baris per file, tanpa library berat tambahan) dan **DESIGN.md** (tampilan *industrial audio hardware* ala Teenage Engineering dengan warna `#0D0D0E`, aksen `#FF3B00`, font monospace, dan grid tegas). Pastikan fitur iOS Audio Unlock, Screen Wake Lock, QR Code, Tap Tempo, dan Latency Offset Slider berfungsi 100%."
