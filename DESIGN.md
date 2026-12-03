# DESIGN.md — ParanoidClicks Design System

> **CRITICAL INSTRUCTION FOR AI CODING ASSISTANTS:**
> Read and strictly enforce every rule in this file before generating or modifying any UI, CSS, Tailwind classes, or React components. Do NOT fall back to generic SaaS, startup, or "AI-generated" visual patterns.

---

## 1. Visual Identity & Aesthetic Direction
* **Design Archetype:** Tactile Industrial Audio Hardware / Precision Studio Rack Gear (inspired by *Teenage Engineering OP-1*, *Elektron Digitakt*, and *Braun Dieter Rams*).
* **Core Philosophy:** **Function-First Minimalism.** Musicians on stage or in dark rehearsal rooms need zero visual clutter, razor-sharp contrast, and unambiguous tactile feedback. Every pixel must serve timing or control.
* **Atmosphere:** Matte anodized aluminum, recessed hardware displays, crisp silk-screened typography, and high-visibility LED indicators.

---

## 2. Anti-AI Visual Guardrails (STRICTLY FORBIDDEN)
To prevent the interface from looking like a generic AI-generated web app, **NEVER** use:
* **NO Gradients:** Zero linear, radial, or mesh gradients (`bg-gradient-to-*` is strictly banned). All surfaces must be flat, matte solid colors.
* **NO Glassmorphism:** Zero `backdrop-blur`, translucent frosted cards, or glowing neon drop-shadows.
* **NO Startup/SaaS Tropes:** Zero hero banners, marketing landing pages, floating bubbles, rounded pill-shaped SaaS buttons, or purple/indigo/cyan color schemes.
* **NO Generic UI Libraries:** Do not import Shadcn, Material UI, Chakra, or Lucide icon packs unless strictly necessary for 1–2 minimalist glyphs. Draw crisp SVG hardware indicators or use pure CSS/HTML geometry.
* **NO Soft Shadows:** Use crisp `1px` structural borders (`#2A2A2E`) instead of blurry drop shadows (`shadow-lg`, `shadow-xl`).

---

## 3. Color System (Strict Hex Tokens)
Use these exact hex codes via Tailwind arbitrary values or CSS variables. Do not deviate.

| Role | Token Name | Hex | Usage |
| :--- | :--- | :--- | :--- |
| **Canvas Background** | `--bg-chassis` | `#0D0D0E` | Main app background (Matte Anodized Black) |
| **Module Surface** | `--bg-module` | `#161618` | Control panels, BPM readout housing, mixer strips |
| **Recessed Well** | `--bg-recessed` | `#09090A` | Inset digital screen areas, input wells |
| **Hardware Border** | `--border-hairline` | `#2A2A2E` | `1px solid` structural dividers separating hardware modules |
| **Primary Text** | `--text-primary` | `#F4F4F5` | Crisp silk-screen off-white labels and active values |
| **Secondary Text** | `--text-muted` | `#71717A` | Technical sub-labels (`BPM`, `OFFSET`, `SYNCED`, `MS`) |
| **Downbeat Accent (Beat 1)** | `--accent-fire` | `#FF3B00` | International Safety Orange — Beat 1 LED, active PLAY state, primary action |
| **Regular Beat Accent** | `--accent-amber` | `#FFB800` | Studio Amber — Beats 2, 3, 4 LED indicators |
| **Sync Lock / Active** | `--status-lock` | `#00E676` | Hardware Phosphor Green — Used ONLY for `CLOCK LOCKED` status dot |

---

## 4. Typography & Hierarchy
* **Primary Display & Numbers:** `'JetBrains Mono'`, `'Space Mono'`, or `'IBM Plex Mono'`, `monospace`.
  * **Mandatory Rule:** Every numeric readout (BPM, Beat Counter, Latency ms, Room Code) **MUST** use `font-variant-numeric: tabular-nums` (`tabular-nums` in Tailwind) so digits never jitter horizontally when incrementing rapidly.
* **Control Labels:** Uppercase, wide letter-spacing (`tracking-[0.15em]`), small micro-labels (`10px`–`11px`, `font-semibold`) mimicking physical silk-screened hardware printing (e.g., `TEMPO // BPM`, `AUDIO OFFSET (MS)`, `TIME SIG`).
* **BPM Readout Scale:** Massive, unmistakable centerpiece (`text-7xl` to `text-8xl` / `72px`–`96px`, `font-bold`, tight line-height `leading-none`).

---

## 5. Layout & Spatial Architecture
* **Viewport Lock:** The main metronome interface must fit inside **`100dvh` (single screen, zero vertical scrolling)** on both mobile phones and desktop monitors. Musicians cannot scroll mid-song.
* **Bento Hardware Grid:** Divide the screen into rigid, edge-to-edge or `1px`-bordered rectangular modules—like a modular synthesizer rack.
* **Corner Radius:** Sharp industrial precision. Use **`rounded-none` (`0px`)** or **`rounded-[2px]` (`2px`)** maximum. Never use `rounded-xl` or `rounded-full` (except for tiny `8px` circular LED status dots).
* **Touch Targets:** All interactive buttons (`PLAY/STOP`, `- BPM`, `+ BPM`, `TAP`, `UNLOCK AUDIO`) must have a minimum height of **`56px`** for effortless thumb/finger operation in dark rooms.

---

## 6. Signature Hardware Components

### A. The 4-LED Beat Sequencer Strip
* Instead of a cheesy swinging pendulum, render a horizontal row of **4 crisp rectangular LED blocks** spanning full container width (`gap-2`, height `24px`–`32px`).
* **Idle State:** Dark recessed `#1E1E22` with `1px solid #2A2A2E`.
* **Beat 1 Active:** Instant snap to solid `#FF3B00` (zero fade-in transition; `transition-none` on attack, fast `75ms` decay on release).
* **Beats 2–4 Active:** Instant snap to solid `#FFB800`.

### B. Full-Screen Visual Strobe (Optional Toggle)
* When `VISUAL FLASH` is enabled, Beat 1 briefly flashes the `#0D0D0E` chassis border or screen perimeter in `#FF3B00` (`opacity-20`) for `50ms`, allowing drummers to see the beat from peripheral vision without looking directly at the phone.

### C. Tactile Transport Controls (`START / STOP`)
* Full-width bottom-anchored hardware switch (`h-16` / `64px`).
* **Stopped State:** Solid `#FF3B00` fill, `#0D0D0E` bold uppercase monospace text (`START ENGINE`).
* **Running State:** Solid `#161618` fill, `2px solid #FF3B00` border, `#FF3B00` text (`STOP ENGINE`).

### D. iOS / Browser Audio Unlock Overlay
* Because Safari/Chrome suspend `AudioContext` until user gesture, display a clean, full-screen industrial lock screen when a Guest joins:
  * Matte `#0D0D0E` background, centered `1px` bordered module, room code in massive monospace, and a single high-contrast `#FF3B00` button: `[ TAP TO ENGAGE AUDIO ENGINE ]`.

---

## 7. Motion & Interaction Physics
* **Zero Sluggish Animations:** Real hardware responds instantaneously. Avoid `duration-300` or `ease-in-out` on triggers.
* **Button Press Feedback:** Use `active:translate-y-[1px]` and instant color inversion on `:active` to simulate physical micro-switch depression.
* **Visual Timing:** LED indicators must trigger inside `requestAnimationFrame` synced strictly to `audioCtx.currentTime`—never driven by React `useState` intervals.
