# Project Instructions: ParanoidClicks

You are building **ParanoidClicks**, a zero-cost, cross-platform multi-user web metronome ready for Vercel deployment.

## Mandatory Context Files
Before writing or modifying any code, always read and strictly follow:
1. `DESIGN.md` — Visual system, color tokens (`#0D0D0E`, `#161618`, `#FF3B00`), tabular monospace typography, and anti-AI UI rules.
2. `ParanoidClicks-ZeroCost-Blueprint.md` — Technical architecture, Web Audio API + inline Web Worker scheduler, and zero-cost real-time sync.

## Coding Standards (Ponytail Style)
- **Strict File Limit:** Keep every component, hook, or utility file under **120 lines of code**. Split logic cleanly if it grows larger.
- **Zero Bloat:** Do not install heavy external UI libraries (no Framer Motion, Material UI, or Lucide icon packs—use minimal inline SVGs).
- **Audio Precision:** Never use `setInterval` on the main thread for audio timing. Always use `AudioContext.currentTime` with an inline Blob Web Worker.
- **Cross-Platform Safeguards:** Always include a prominent user-gesture button to unlock iOS Safari `AudioContext` and implement `navigator.wakeLock` to prevent mobile screen sleep.
