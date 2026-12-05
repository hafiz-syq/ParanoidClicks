import { probeOn, probePoint } from './probe';

export type SoundPreset = 'wood' | 'beep' | 'cowbell';

type Voice = { freq: number; type: OscillatorType };

const VOICES: Record<SoundPreset, Voice> = {
  wood: { freq: 880, type: 'triangle' },
  beep: { freq: 1000, type: 'sine' },
  cowbell: { freq: 540, type: 'square' },
};

export type ScheduledBeat = { time: number; beat: number; downbeat: boolean };

// Steps of grid time to skip after a stall, so counter and grid move together
// and beat numbers match other clients instead of drifting a fraction each time.
export function catchUp(lateSec: number, stepSec: number) {
  return lateSec <= stepSec / 2 ? 0 : Math.ceil(lateSec / stepSec);
}
export function alignStart(leadMs: number, stepSec: number) {
  const raw = leadMs / 1000;
  if (raw >= 0) return { missed: 0, offset: raw };
  // A target that is only a fraction of a step in the past (unlock took a
  // little longer than the planned lead) must not inject a whole step: that
  // turns a few ms of delay into an audible 465 ms jump and desyncs the step
  // counter. Start now instead and let the drift governor clean up the phase.
  if (-raw <= stepSec / 2) return { missed: 0, offset: 0 };
  const missed = Math.ceil(-raw / stepSec);
  return { missed, offset: raw + missed * stepSec };
}
export class PrecisionMetronome {
  private ctx: AudioContext | null = null;
  private worker: Worker | null = null;
  private queue: ScheduledBeat[] = [];
  private live = new Set<OscillatorNode>();
  private nextTime = 0;
  private step = 0;
  private playing = false;
  bpm = 120;
  beatsPerBar = 4;
  subdivision = 1;
  preset: SoundPreset = 'wood';
  volume = 0.8;
  latencyOffsetMs = 0;
  get running() { return this.playing; }
  get currentStep() { return this.step; }
  // Probe-only: the audio clock itself, so a run can be checked for the audio
  // device running at a different rate than Date.now(), which no grid maths fixes.
  clockNow() { return this.ctx ? this.ctx.currentTime : null; }
  // Wall time of the grid boundary the next step belongs to. A guest that snaps
  // its start to this lands on the room grid instead of mid-step.
  gridNow() {
    if (!this.ctx || !this.playing) return null;
    return { step: this.step, timeMs: Date.now() + (this.nextTime - this.ctx.currentTime) * 1000 };
  }
  alignStep(n: number) { this.step = n; }
  unlock(): Promise<void> {
    const w = window as unknown as { webkitAudioContext: typeof AudioContext };
    this.ctx ??= new (window.AudioContext ?? w.webkitAudioContext)();
    return this.ctx.state === 'suspended' ? this.ctx.resume() : Promise.resolve();
  }
  private get stepSeconds() { return 60 / this.bpm / this.subdivision; }
  private get audibleLatency() { return (this.ctx?.baseLatency || 0) + (this.ctx?.outputLatency || 0); }
  private click(time: number, downbeat: boolean, sub: boolean) {
    if (!this.ctx || this.volume <= 0) return;
    const voice = VOICES[this.preset];
    const at = Math.max(time - this.audibleLatency, this.ctx.currentTime);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = voice.type;
    osc.frequency.setValueAtTime(voice.freq * (downbeat ? 1.5 : sub ? 0.75 : 1), at);
    gain.gain.setValueAtTime((sub ? 0.4 : 1) * this.volume, at);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.045);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(at), osc.stop(at + 0.05);
    this.live.add(osc);
    osc.onended = () => this.live.delete(osc);
  }
  private schedule = () => {
    const ctx = this.ctx;
    if (!ctx || !this.playing) return;
    const stepSec = this.stepSeconds;
    const steps = catchUp(ctx.currentTime - this.nextTime, stepSec);
    this.step += steps;
    this.nextTime += steps * stepSec;
    const total = this.beatsPerBar * this.subdivision;
    while (this.nextTime < ctx.currentTime + 0.12 + this.audibleLatency) {
      const step = this.step % total;
      const downbeat = step === 0;
      const sub = step % this.subdivision !== 0;
      this.click(this.nextTime + this.latencyOffsetMs / 1000, downbeat, sub);
      if (!sub) {
        this.queue.push({ time: this.nextTime, beat: Math.floor(step / this.subdivision), downbeat });
      }
      this.nextTime += stepSec;
      this.step += 1;
    }
  };
  start(atLocalMs: number, startStep = 0) {
    void this.unlock();
    const ctx = this.ctx;
    if (!ctx || ctx.state !== 'running') return { missed: -1, next: 0 };
    const leadMs = atLocalMs - Date.now();
    const stepSec = this.stepSeconds;
    const { missed, offset } = alignStart(leadMs, stepSec);
    if (probeOn()) {
      probePoint('alignStart', {
        role: 0,
        leadMs,
        stepSecMs: stepSec * 1000,
        missed,
        offsetMs: offset * 1000,
        startStep,
        newStep: startStep + missed,
        atLocalMinusNow: atLocalMs - Date.now(),
      });
    }
    this.step = startStep + missed;
    this.nextTime = ctx.currentTime + offset;
    this.queue = [];
    this.playing = true; this.worker?.terminate();
    this.worker = new Worker(URL.createObjectURL(new Blob(['setInterval(function () { postMessage(0); }, 20);'], { type: 'application/javascript' })));
    this.worker.onmessage = this.schedule;
    this.schedule();
    return { missed, next: Date.now() + (this.nextTime - ctx.currentTime) };
  }
  rebase(deltaMs: number) {
    if (!this.playing || deltaMs === 0) return;
    this.nextTime += deltaMs / 1000;
    for (const beat of this.queue) beat.time += deltaMs / 1000;
  }
  stop() {
    this.playing = false; this.worker?.terminate(); this.worker = null; this.queue = [];
    for (const osc of this.live) osc.stop();
    this.live.clear();
  }
  drainVisual(): ScheduledBeat | null {
    if (!this.ctx) return null;
    let hit: ScheduledBeat | null = null;
    while (this.queue.length > 0 && this.queue[0].time <= this.ctx.currentTime) hit = this.queue.shift() ?? hit;
    return hit;
  }
}
