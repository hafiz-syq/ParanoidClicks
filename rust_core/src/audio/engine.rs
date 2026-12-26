//! Platform audio output engine.
//!
//! - Android: Oboe (low-latency AAudio / OpenSL ES).
//! - Desktop (Windows, etc.): CPAL.
//!
//! The audio callback only reads atomics from `GLOBAL_STATE` and writes into
//! the output buffer. It does not allocate, lock, or block.

use crate::audio::click_gen::{ClickAccent, ClickGenerator};
use crate::state::state;
use std::sync::atomic::Ordering;
use std::sync::mpsc;
use std::sync::Mutex;
use std::thread::{self, JoinHandle};

/// Master headroom gain so full-scale clicks do not clip.
const MASTER_GAIN: f32 = 0.85;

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
    sample_rate: f32,
    initialized: bool,

    // Cached snapshot of GLOBAL_STATE, refreshed once per audio block.
    playing: bool,
    bpm: f32,
    numerator: u8,
    subdivision: u8,
    click_volume: f32,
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
            sample_rate: 0.0,
            initialized: false,
            playing: false,
            bpm: 120.0,
            numerator: 4,
            subdivision: SUB_QUARTER,
            click_volume: 0.85,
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
                // Start of playback: reset to beat 0 and fire the downbeat now.
                self.beat_index = 0;
                self.sub_index = 0;
                self.samples_until_next = 0.0;
                self.click.reset();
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
        } else if self.was_playing {
            // Playback stopped: silence voice and reset timing.
            self.click.reset();
            self.beat_index = 0;
            self.sub_index = 0;
            self.samples_until_next = 0.0;
            state().current_beat.store(0, Ordering::Relaxed);
        }

        self.was_playing = self.playing;

        let sample = self.click.next_sample() * self.click_volume * MASTER_GAIN;

        if self.playing || sample != 0.0 {
            if self.split_pan_foh {
                // Live FOH: click only on left channel (in-ear), right reserved for track.
                (sample, 0.0)
            } else {
                (sample, sample)
            }
        } else {
            (0.0, 0.0)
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

// ---------------------------------------------------------------------------
// Platform backends
// ---------------------------------------------------------------------------

#[cfg(target_os = "android")]
mod platform {
    use super::*;
    use oboe::{
        AudioOutputCallback, AudioOutputStreamSafe, AudioStream, AudioStreamBuilder,
        DataCallbackResult, PerformanceMode, SharingMode, Stereo,
    };

    struct OboeCallback {
        processor: AudioProcessor,
    }

    impl AudioOutputCallback for OboeCallback {
        type FrameType = (f32, Stereo);

        fn on_audio_ready(
            &mut self,
            stream: &mut dyn AudioOutputStreamSafe,
            frames: &mut [(f32, f32)],
        ) -> DataCallbackResult {
            if !self.processor.initialized {
                self.processor.init(stream.get_sample_rate() as f32);
            }
            self.processor.refresh_state();
            for frame in frames.iter_mut() {
                let (l, r) = self.processor.next_frame();
                frame.0 = l;
                frame.1 = r;
            }
            DataCallbackResult::Continue
        }
    }

    pub fn run_stream(
        stop_rx: mpsc::Receiver<()>,
        ready_tx: mpsc::Sender<Result<(), String>>,
    ) -> Result<(), String> {
        let mut stream = AudioStreamBuilder::default()
            .set_performance_mode(PerformanceMode::LowLatency)
            .set_sharing_mode(SharingMode::Shared)
            .set_format::<f32>()
            .set_channel_count::<Stereo>()
            .set_callback(OboeCallback {
                processor: AudioProcessor::new(),
            })
            .open_stream()
            .map_err(|e| format!("Oboe open_stream failed: {e}"))?;

        stream
            .start()
            .map_err(|e| format!("Oboe start failed: {e}"))?;

        let _ = ready_tx.send(Ok(()));

        // Block until the control thread asks us to stop.
        let _ = stop_rx.recv();
        let _ = stream.stop();
        Ok(())
    }
}

#[cfg(not(target_os = "android"))]
mod platform {
    use super::*;
    use cpal::traits::{DeviceTrait, HostTrait, StreamTrait};
    use cpal::{FromSample, SampleFormat, SizedSample, Stream, StreamConfig};

    fn build_stream<T>(
        device: &cpal::Device,
        config: &StreamConfig,
        channels: usize,
        processor: AudioProcessor,
    ) -> Result<Stream, cpal::BuildStreamError>
    where
        T: SizedSample + FromSample<f32>,
    {
        let mut processor = processor;
        device.build_output_stream(
            config,
            move |data: &mut [T], _| {
                processor.refresh_state();
                for frame in data.chunks_mut(channels) {
                    let (l, r) = processor.next_frame();
                    if channels == 1 {
                        frame[0] = T::from_sample((l + r) * 0.5);
                    } else {
                        frame[0] = T::from_sample(l);
                        frame[1] = T::from_sample(r);
                        for sample in frame.iter_mut().skip(2) {
                            *sample = T::from_sample(0.0);
                        }
                    }
                }
            },
            |err| eprintln!("ParanoidClicks audio stream error: {err}"),
            None,
        )
    }

    pub fn run_stream(
        stop_rx: mpsc::Receiver<()>,
        ready_tx: mpsc::Sender<Result<(), String>>,
    ) -> Result<(), String> {
        let host = cpal::default_host();
        let device = host
            .default_output_device()
            .ok_or_else(|| "No audio output device found".to_string())?;
        let supported = device
            .default_output_config()
            .map_err(|e| format!("No output config: {e}"))?;

        let sample_format = supported.sample_format();
        let config: StreamConfig = supported.into();
        let channels = config.channels as usize;
        let sample_rate = config.sample_rate.0 as f32;

        let mut processor = AudioProcessor::new();
        processor.init(sample_rate);

        let stream = match sample_format {
            SampleFormat::F32 => build_stream::<f32>(&device, &config, channels, processor)
                .map_err(|e| format!("Failed to build stream: {e}")),
            SampleFormat::I16 => build_stream::<i16>(&device, &config, channels, processor)
                .map_err(|e| format!("Failed to build stream: {e}")),
            SampleFormat::U16 => build_stream::<u16>(&device, &config, channels, processor)
                .map_err(|e| format!("Failed to build stream: {e}")),
            other => Err(format!("Unsupported sample format: {other:?}")),
        }?;

        stream
            .play()
            .map_err(|e| format!("Failed to start stream: {e}"))?;

        let _ = ready_tx.send(Ok(()));

        let _ = stop_rx.recv();
        drop(stream);
        Ok(())
    }
}

// ---------------------------------------------------------------------------
// Engine lifecycle (called from Flutter thread only, never from audio callback)
// ---------------------------------------------------------------------------

struct EngineHandle {
    stop_tx: mpsc::Sender<()>,
    thread: Option<JoinHandle<()>>,
}

static ENGINE: Mutex<Option<EngineHandle>> = Mutex::new(None);

/// Start the audio output stream if it is not running yet.
pub fn start_engine() -> Result<(), String> {
    let mut guard = ENGINE
        .lock()
        .map_err(|_| "Audio engine lock poisoned".to_string())?;
    if guard.is_some() {
        return Ok(());
    }

    let (stop_tx, stop_rx) = mpsc::channel::<()>();
    let (ready_tx, ready_rx) = mpsc::channel::<Result<(), String>>();

    let thread = thread::Builder::new()
        .name("paranoid-clicks-audio".to_string())
        .spawn(move || {
            if let Err(err) = platform::run_stream(stop_rx, ready_tx) {
                eprintln!("ParanoidClicks audio engine stopped with error: {err}");
            }
        })
        .map_err(|e| format!("Failed to spawn audio thread: {e}"))?;

    let ready = ready_rx
        .recv()
        .map_err(|_| "Audio thread exited before starting".to_string())?;

    match ready {
        Ok(()) => {
            *guard = Some(EngineHandle {
                stop_tx,
                thread: Some(thread),
            });
            Ok(())
        }
        Err(err) => {
            let _ = thread.join();
            Err(err)
        }
    }
}

/// Stop the audio output stream if it is running.
pub fn stop_engine() -> Result<(), String> {
    let handle = {
        let mut guard = ENGINE
            .lock()
            .map_err(|_| "Audio engine lock poisoned".to_string())?;
        guard.take()
    };

    if let Some(mut handle) = handle {
        let _ = handle.stop_tx.send(());
        if let Some(thread) = handle.thread.take() {
            let _ = thread.join();
        }
    }
    Ok(())
}
