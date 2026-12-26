//! Sharp click synthesizer for the metronome engine.
//!
//! The generator is allocation-free and lock-free so it can run inside the
//! real-time audio callback thread.

const FREQ_DOWNBEAT: f32 = 2200.0;
const FREQ_BEAT: f32 = 1600.0;
const FREQ_SUBDIVISION: f32 = 1100.0;

const AMP_DOWNBEAT: f32 = 1.0;
const AMP_BEAT: f32 = 0.72;
const AMP_SUBDIVISION: f32 = 0.38;

// Exponential decay time constants in seconds.
const DECAY_DOWNBEAT: f32 = 0.028;
const DECAY_BEAT: f32 = 0.020;
const DECAY_SUBDIVISION: f32 = 0.014;

const SILENCE_THRESHOLD: f32 = 0.0004;
const TWO_PI: f32 = std::f32::consts::TAU;

/// Accent level for one click event.
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum ClickAccent {
    /// Beat 1 of the bar (downbeat): highest and brightest.
    Downbeat,
    /// Regular beat inside the bar.
    Beat,
    /// Subdivision between main beats: softest and lowest.
    Subdivision,
}

/// Sharp percussive click voice. Holds no heap memory.
pub struct ClickGenerator {
    sample_rate: f32,
    phase: f32,
    phase_inc: f32,
    env: f32,
    env_decay: f32,
    active: bool,
}

impl ClickGenerator {
    pub const fn new() -> Self {
        Self {
            sample_rate: 48_000.0,
            phase: 0.0,
            phase_inc: 0.0,
            env: 0.0,
            env_decay: 0.0,
            active: false,
        }
    }

    pub fn set_sample_rate(&mut self, sample_rate: f32) {
        self.sample_rate = sample_rate.max(8000.0);
    }

    /// Silence the voice immediately.
    pub fn reset(&mut self) {
        self.active = false;
        self.env = 0.0;
        self.phase = 0.0;
    }

    /// Start a new click with the given accent level.
    pub fn trigger(&mut self, accent: ClickAccent) {
        let (freq, amp, decay_secs) = match accent {
            ClickAccent::Downbeat => (FREQ_DOWNBEAT, AMP_DOWNBEAT, DECAY_DOWNBEAT),
            ClickAccent::Beat => (FREQ_BEAT, AMP_BEAT, DECAY_BEAT),
            ClickAccent::Subdivision => (FREQ_SUBDIVISION, AMP_SUBDIVISION, DECAY_SUBDIVISION),
        };

        self.phase = 0.0;
        self.phase_inc = TWO_PI * freq / self.sample_rate;
        self.env = amp;
        self.env_decay = (-1.0 / (decay_secs * self.sample_rate)).exp();
        self.active = true;
    }

    /// Produce the next mono sample. Returns `0.0` when idle.
    #[inline]
    pub fn next_sample(&mut self) -> f32 {
        if !self.active {
            return 0.0;
        }

        // Cosine phase starts at 1.0, so sample 0 already hits the peak
        // (zero attack latency). Fundamental plus a little second harmonic.
        let sample = (self.phase.cos() + 0.35 * (2.0 * self.phase).cos()) * 0.74 * self.env;

        self.phase += self.phase_inc;
        if self.phase >= TWO_PI {
            self.phase -= TWO_PI;
        }

        self.env *= self.env_decay;
        if self.env < SILENCE_THRESHOLD {
            self.active = false;
            self.env = 0.0;
        }

        sample
    }

    pub fn is_active(&self) -> bool {
        self.active
    }
}

impl Default for ClickGenerator {
    fn default() -> Self {
        Self::new()
    }
}
