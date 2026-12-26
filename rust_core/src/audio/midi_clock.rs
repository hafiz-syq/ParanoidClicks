//! MIDI Timing Clock (24 PPQN) generator state, owned by the audio thread.
//!
//! Reads/writes only atomics from `GLOBAL_STATE`. No allocation, no lock.

use crate::state::state;
use std::sync::atomic::Ordering;

pub const EVENT_NONE: u8 = 0;
pub const EVENT_START: u8 = 1;
pub const EVENT_STOP: u8 = 2;

/// MIDI Timing Clock resolution: 24 pulses per quarter note.
const PPQN: f64 = 24.0;

pub struct MidiClock {
    /// Fractional pulse accumulator (samples are converted to pulses).
    phase: f64,
}

impl MidiClock {
    pub const fn new() -> Self {
        Self { phase: 0.0 }
    }

    /// Playback started: arm the first pulse on frame 0 and publish Start.
    #[inline]
    pub fn on_start(&mut self) {
        self.phase = 1.0;
        state()
            .midi_transport_event
            .store(EVENT_START, Ordering::Relaxed);
    }

    /// Playback stopped: clear accumulator and publish Stop.
    #[inline]
    pub fn on_stop(&mut self) {
        self.phase = 0.0;
        state()
            .midi_transport_event
            .store(EVENT_STOP, Ordering::Relaxed);
    }

    /// Advance one audio frame and emit every due 24 PPQN pulse.
    #[inline]
    pub fn advance(&mut self, bpm: f32, sample_rate: f32) {
        let inc = (bpm as f64 * PPQN) / (60.0 * sample_rate as f64);
        self.phase += inc;
        let st = state();
        while self.phase >= 1.0 {
            self.phase -= 1.0;
            st.midi_clock_counter.fetch_add(1, Ordering::Relaxed);
        }
    }
}

impl Default for MidiClock {
    fn default() -> Self {
        Self::new()
    }
}
