//! Platform audio output backends (Oboe on Android, CPAL elsewhere).

use crate::audio::processor::AudioProcessor;
use std::sync::mpsc;

#[cfg(target_os = "android")]
mod platform_impl {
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
mod platform_impl {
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

pub use platform_impl::run_stream;
