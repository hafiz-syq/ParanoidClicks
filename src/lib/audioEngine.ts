export type SoundPreset = 'wood' | 'beep' | 'cowbell';

type Voice = { freq: number; type: OscillatorType };

const VOICES: Record<SoundPreset, Voice> = {
  wood: { freq: 880, type: 'triangle' },
  beep: { freq: 1000, type: 'sine' },
  cowbell: { freq: 540, type: 'square' },
};

export type ScheduledBeat = { time: number; beat: number; downbeat: boolean };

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
  alignStep(n: number) { this.step = n; }
  unlock(): Promise<void> {
    if (!this.ctx) {
      const w = window as unknown as { webkitAudioContext: typeof AudioContext };
      this.ctx = new (window.AudioContext ?? w.webkitAudioContext)();
    }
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
    if (this.nextTime < ctx.currentTime - stepSec / 2) {
      const missed = Math.ceil((ctx.currentTime - this.nextTime) / stepSec);
      this.step += missed;
      this.nextTime += missed * stepSec;
    }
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
    if (!ctx || ctx.state !== 'running') return;
    const stepSec = this.stepSeconds;
    const leadMs = atLocalMs - Date.now();
    if (leadMs < 0) {
      const missed = Math.ceil(-leadMs / 1000 / stepSec);
      this.step = startStep + missed;
      const first = ctx.currentTime + Math.max(0, startStep * stepSec + leadMs / 1000 + missed * stepSec);
      this.nextTime = first;
    } else {
      this.step = startStep;
      this.nextTime = ctx.currentTime + startStep * stepSec + leadMs / 1000;
    }
    this.queue = [];
    this.playing = true;
    this.worker?.terminate();
    this.worker = new Worker(URL.createObjectURL(new Blob(['setInterval(function () { postMessage(0); }, 20);'], { type: 'application/javascript' })));
    this.worker.onmessage = this.schedule;
    this.schedule();
  }
  rebase(deltaMs: number) {
    if (!this.playing || deltaMs === 0) return;
    this.nextTime += deltaMs / 1000;
    for (const beat of this.queue) beat.time += deltaMs / 1000;
  }
  stop() {
    this.playing = false;
    this.worker?.terminate(); this.worker = null;
    this.queue = [];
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
