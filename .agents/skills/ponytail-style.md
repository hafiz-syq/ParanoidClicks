---
name: ponytail-style
description: Enforce lazy senior developer principles—write 90% less code, zero bloat, strict file size caps, and native browser APIs over heavy dependencies.
---

# Ponytail Style Coding Skill

Apply these strict rules whenever generating or refactoring code in this repository:

## 1. Hard File & Function Caps
- **Max File Length:** Every `.ts` or `.tsx` file must stay under **120 lines of code**. If a file approaches 120 lines, extract pure logic into a small utility or custom hook.
- **Max Function Length:** Keep functions and React components under **35 lines**.
- **Single Responsibility:** One file = one clear purpose (e.g., `audioEngine.ts` handles Web Audio synthesis only; `clockSync.ts` handles NTP offset math only).

## 2. Zero Dependency Bloat
- **No UI Component Libraries:** Do not install Material UI, Chakra, Shadcn, or Framer Motion. Build crisp hardware-style buttons and LED indicators with plain Tailwind CSS utility classes.
- **No Icon Packs:** Do not install `lucide-react` or `react-icons`. Write minimal inline `<svg>` elements (under 5 lines each) only when necessary.
- **Native Browser APIs First:**
  - Use `Web Audio API` (`OscillatorNode` + `GainNode`) instead of loading `.mp3`/`.wav` audio assets.
  - Use inline `Blob` + `URL.createObjectURL` for the `Web Worker` instead of configuring complex bundler worker plugins.
  - Use `localStorage` for persisting user offset and setlists—no external state management libraries like Redux or Zustand.

## 3. Code Hygiene & Anti-Overengineering
- **No Premature Abstraction:** Do not create factories, wrappers, or enterprise interfaces for simple state. Use standard React `useState`, `useRef`, and `useEffect`.
- **Flat Control Flow:** Prefer early returns over nested `if/else` blocks.
- **Zero Fluff:** Never leave commented-out code, unused imports, verbose JSDoc blocks, or placeholder comments (`// implement later`).
