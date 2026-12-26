//! Sample-accurate metronome + clock-locked backing track processor.
//!
//! Owned exclusively by the audio thread. Reads only atomics from
//! `GLOBAL_STATE` and lock-free ring buffer frames. No allocation, no lock.

use crate::audio::click_gen::{ClickAccent, ClickGenerator};
use crate::audio::midi_clock::MidiClock;
use crate::audio::track_player::{self, TrackReader};
use crate::state::state;
use std::sync::atomic::Ordering;

/// Master headroom gain so full-scale clicks do not clip.
pub const MASTER_GAIN: f32 = 0.85;

/// Subdivision values stored in `EngineState::subdivision`.
const SUB_QUARTER: u8 = 0;
const SUB_EIGHTH: u8 = 1;
const SUB_TRIPLET: u8 = 2;
const SUB_SIXTEENTH: u8 = 3;
const SUB_DOTTED_EIGHTH: u8 = 4;

fn ticks_per_beat(subdivision: u8) -> f64 {
    match subdivision {
        SUB_EIGHTH => 2.0,
        SUB_TRIPLET => 3.0,
        SUB_SIXTEENTH => 4.0,
        SUB_DOTTED_EIGHTH => 3.0,
        SUB_QUARTER | _ => 1.0,
    }
}

/// Timing + synthesis state owned exclusively by the audio thread.
pub struct AudioProcessor {
    click: ClickGenerator,
    track: TrackReader,
    midi: MidiClock,
    sample_rate: f32,
    pub initialized: bool,

    // Cached snapshot of GLOBAL_STATE, refreshed once per audio block.
    playing: bool,
    bpm: f32,
    numerator: u8,
    subdivision: u8,
    click_volume: f32,
    track_volume: f32,
    split_pan_foh: bool,

    // Transport timing.
    samples_until_next: f64,
    beat_index: u8,
    sub_index: u8,
    was_playing: bool,
}

impl AudioProcessor {
    pub const fn new() -> Self {
        Self {
            click: ClickGenerator::new(),
            track: TrackReader::new(),
            midi: MidiClock::new(),
            sample_rate: 0.0,
            initialized: false,
            playing: false,
            bpm: 120.0,
            numerator: 4,
            subdivision: SUB_QUARTER,
            click_volume: 0.85,
            track_volume: 0.80,
            split_pan_foh: false,
            samples_until_next: 0.0,
            beat_index: 0,
            sub_index: 0,
            was_playing: false,
        }
    }

    /// Set the hardware sample rate once. Calling again is a no-op.
    pub fn init(&mut self, sample_rate: f32) {
        if self.initialized {
            return;
        }
        self.sample_rate = sample_rate.max(8000.0);
        self.click.set_sample_rate(self.sample_rate);
        self.initialized = true;
    }

    /// Read the control state from `GLOBAL_STATE` using only atomics.
    #[inline]
    pub fn refresh_state(&mut self) {
        let st = state();
        self.playing = st.is_playing.load(Ordering::Relaxed);
        self.bpm = st.get_bpm().clamp(30, 300) as f32;
        self.numerator = st.numerator.load(Ordering::Relaxed).max(1);
        self.subdivision = st.subdivision.load(Ordering::Relaxed).min(SUB_DOTTED_EIGHTH);
        self.click_volume = st.click_volume_pct.load(Ordering::Relaxed).min(100) as f32 / 100.0;
        self.track_volume = st.track_volume_pct.load(Ordering::Relaxed).min(100) as f32 / 100.0;
        self.split_pan_foh = st.split_pan_foh.load(Ordering::Relaxed);
    }

    /// Render one stereo frame (left, right).
    #[inline]
    pub fn next_frame(&mut self) -> (f32, f32) {
        if !self.initialized {
            self.init(48_000.0);
        }

        if self.playing {
            if !self.was_playing {
                // Start of playback: reset beat 0 and rewind track to frame 0.
                self.beat_index = 0;
                self.sub_index = 0;
                self.samples_until_next = 0.0;
                self.click.reset();
                track_player::request_reset();
                self.midi.on_start();
            }

            self.samples_until_next -= 1.0;
            if self.samples_until_next <= 0.0 {
                self.fire_tick();
                let beat_samples = 60.0 / self.bpm as f64 * self.sample_rate as f64;
                let step_samples = beat_samples / ticks_per_beat(self.subdivision);
                self.samples_until_next += step_samples;
                if self.samples_until_next < 0.0 {
                    self.samples_until_next = 0.0;
                }
            }
            self.midi.advance(self.bpm, self.sample_rate);
        } else if self.was_playing {
            // Playback stopped: silence voice, rewind track, reset timing.
            self.click.reset();
            self.beat_index = 0;
            self.sub_index = 0;
            self.samples_until_next = 0.0;
            track_player::request_reset();
            self.midi.on_stop();
            state().current_beat.store(0, Ordering::Relaxed);
        }

        self.was_playing = self.playing;

        let click_sample = self.click.next_sample() * self.click_volume * MASTER_GAIN;

        self.track.sync();
        let (track_l, track_r) = if self.playing {
            let (l, r) = self.track.next_frame();
            let g = self.track_volume * MASTER_GAIN;
            (l * g, r * g)
        } else {
            (0.0, 0.0)
        };

        if self.split_pan_foh {
            // Live FOH: only click on L (in-ear), only backing track on R (FOH).
            let mono_track = (track_l + track_r) * 0.5;
            (click_sample, mono_track)
        } else {
            (click_sample + track_l, click_sample + track_r)
        }
    }

    #[inline]
    fn fire_tick(&mut self) {
        let accent = if self.sub_index == 0 {
            if self.beat_index == 0 {
                ClickAccent::Downbeat
            } else {
                ClickAccent::Beat
            }
        } else {
            ClickAccent::Subdivision
        };

        self.click.trigger(accent);

        if self.sub_index == 0 {
            let st = state();
            st.current_beat.store(self.beat_index, Ordering::Relaxed);
            st.beat_tick_counter.fetch_add(1, Ordering::Relaxed);
        }

        let tpb = ticks_per_beat(self.subdivision) as u8;
        self.sub_index += 1;
        if self.sub_index >= tpb {
            self.sub_index = 0;
            self.beat_index = (self.beat_index + 1) % self.numerator;
        }
    }
}

impl Default for AudioProcessor {
    fn default() -> Self {
        Self::new()
    }
}
