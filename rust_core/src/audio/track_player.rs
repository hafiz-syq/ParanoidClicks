//! Clock-locked backing track player.
//!
//! Decodes WAV/OGG/MP3 on a background thread and feeds stereo PCM into a
//! lock-free ring buffer. The audio thread reads one stereo frame per output
//! frame. No allocation or blocking mutex in the callback.

use crate::audio::track_decode::decode_stereo;
use ringbuf::traits::{Consumer, Producer, Split};
use ringbuf::{HeapCons, HeapProd, HeapRb};
use std::path::Path;
use std::sync::atomic::{AtomicBool, AtomicU32, AtomicU64, Ordering};
use std::sync::{Arc, Mutex, OnceLock};
use std::thread;
use std::time::Duration;

/// Ring buffer holds 1 second of stereo frames (~48 kHz).
const RB_FRAMES: usize = 48_000;

struct TrackShared {
    pcm: Mutex<Arc<Vec<f32>>>, // stereo interleaved
    frames: AtomicU64,
    generation: AtomicU32,
    reset_req: AtomicBool,
    load_seq: AtomicU32,
    consumer: Mutex<Option<HeapCons<f32>>>,
}

fn shared() -> &'static TrackShared {
    static SHARED: OnceLock<TrackShared> = OnceLock::new();
    SHARED.get_or_init(|| TrackShared {
        pcm: Mutex::new(Arc::new(Vec::new())),
        frames: AtomicU64::new(0),
        generation: AtomicU32::new(0),
        reset_req: AtomicBool::new(false),
        load_seq: AtomicU32::new(0),
        consumer: Mutex::new(None),
    })
}

/// Ask the feeder thread to restart from frame 0 with a fresh ring buffer.
pub fn request_reset() {
    shared().reset_req.store(true, Ordering::Release);
}

/// Number of stereo frames in the loaded track (0 = none).
pub fn frames_loaded() -> u64 {
    shared().frames.load(Ordering::Acquire)
}

/// Generation of the current ring buffer, polled by the audio thread.
#[inline]
pub fn generation() -> u32 {
    shared().generation.load(Ordering::Acquire)
}

/// Try to take the newest consumer without blocking the audio thread.
#[inline]
pub fn try_take_consumer() -> Option<HeapCons<f32>> {
    let mut guard = shared().consumer.try_lock().ok()?;
    guard.take()
}

/// Decode a file in the background and start feeding the ring buffer.
pub fn load(file_path: String) -> anyhow::Result<()> {
    if !Path::new(&file_path).is_file() {
        anyhow::bail!("File not found: {file_path}");
    }
    let seq = shared().load_seq.fetch_add(1, Ordering::SeqCst) + 1;
    thread::Builder::new()
        .name("paranoid-clicks-track".to_string())
        .spawn(move || match decode_stereo(&file_path) {
            Ok(pcm) => {
                let sh = shared();
                if sh.load_seq.load(Ordering::SeqCst) != seq {
                    return;
                }
                let pcm = Arc::new(pcm);
                sh.frames.store((pcm.len() / 2) as u64, Ordering::Release);
                *sh.pcm.lock().unwrap() = pcm.clone();
                sh.reset_req.store(true, Ordering::Release);
                feeder_loop(pcm, seq);
            }
            Err(err) => eprintln!("ParanoidClicks track decode failed: {err}"),
        })
        .map_err(|e| anyhow::anyhow!("spawn track thread: {e}"))?;
    Ok(())
}

/// Drop the loaded track and silence the ring buffer.
pub fn unload() {
    let sh = shared();
    sh.load_seq.fetch_add(1, Ordering::SeqCst);
    sh.frames.store(0, Ordering::Release);
    *sh.pcm.lock().unwrap() = Arc::new(Vec::new());
    *sh.consumer.lock().unwrap() = None;
    sh.generation.fetch_add(1, Ordering::SeqCst);
    sh.reset_req.store(false, Ordering::Release);
}

fn feeder_loop(pcm: Arc<Vec<f32>>, seq: u32) {
    let sh = shared();
    let mut prod: Option<HeapProd<f32>> = None;
    let mut cursor = 0usize;
    loop {
        if sh.load_seq.load(Ordering::SeqCst) != seq {
            return;
        }
        if prod.is_none() || sh.reset_req.swap(false, Ordering::AcqRel) {
            let (p, c) = HeapRb::<f32>::new(RB_FRAMES * 2).split();
            prod = Some(p);
            cursor = 0;
            *sh.consumer.lock().unwrap() = Some(c);
            sh.generation.fetch_add(1, Ordering::SeqCst);
        }
        let p = prod.as_mut().unwrap();
        let mut pushed = 0;
        while cursor < pcm.len() && pushed < 4096 {
            if p.try_push(pcm[cursor]).is_err() {
                break;
            }
            cursor += 1;
            pushed += 1;
        }
        if pushed == 0 || cursor >= pcm.len() {
            thread::sleep(Duration::from_millis(2));
        }
    }
}

/// Audio-thread side reader. Owns the current ring buffer consumer.
pub struct TrackReader {
    cons: Option<HeapCons<f32>>,
    gen: u32,
}

impl TrackReader {
    pub const fn new() -> Self {
        Self { cons: None, gen: 0 }
    }

    /// Switch to a newer ring buffer when the feeder publishes one.
    #[inline]
    pub fn sync(&mut self) {
        let g = generation();
        if g != self.gen {
            self.cons = None;
            if let Some(c) = try_take_consumer() {
                self.cons = Some(c);
            }
            self.gen = g;
        }
    }

    /// Pop one stereo frame without blocking or allocating.
    #[inline]
    pub fn next_frame(&mut self) -> (f32, f32) {
        let Some(c) = self.cons.as_mut() else {
            return (0.0, 0.0);
        };
        let l = c.try_pop().unwrap_or(0.0);
        let r = c.try_pop().unwrap_or(0.0);
        (l, r)
    }
}

impl Default for TrackReader {
    fn default() -> Self {
        Self::new()
    }
}
