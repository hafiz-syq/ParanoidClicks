use std::sync::atomic::{AtomicBool, AtomicU32, AtomicU8, Ordering};
use std::sync::OnceLock;

pub struct EngineState {
    pub is_playing: AtomicBool,
    pub bpm: AtomicU32,           // Bilangan bulat 30..300 BPM
    pub numerator: AtomicU8,      // Contoh: 4 untuk 4/4
    pub denominator: AtomicU8,    // Contoh: 4 untuk 4/4
    pub subdivision: AtomicU8,    // 0=Quarter, 1=Eighth, 2=Triplet, 3=Sixteenth, 4=DottedEighth
    pub current_beat: AtomicU8,   // Ketukan aktif saat ini (0-indexed)
    pub beat_tick_counter: AtomicU32, // Bertambah setiap ketukan/downbeat baru
    pub click_volume_pct: AtomicU8,
    pub track_volume_pct: AtomicU8,
    pub split_pan_foh: AtomicBool, // true = Click di L, Track di R
    pub midi_clock_counter: AtomicU32, // Total pulse MIDI Timing Clock (24 PPQN)
    pub midi_transport_event: AtomicU8, // 0=None, 1=Start 0xFA, 2=Stop 0xFC
}

impl EngineState {
    pub fn new() -> Self {
        Self {
            is_playing: AtomicBool::new(false),
            bpm: AtomicU32::new(120),
            numerator: AtomicU8::new(4),
            denominator: AtomicU8::new(4),
            subdivision: AtomicU8::new(0),
            current_beat: AtomicU8::new(0),
            beat_tick_counter: AtomicU32::new(0),
            click_volume_pct: AtomicU8::new(85),
            track_volume_pct: AtomicU8::new(80),
            split_pan_foh: AtomicBool::new(false),
            midi_clock_counter: AtomicU32::new(0),
            midi_transport_event: AtomicU8::new(0),
        }
    }

    pub fn set_bpm(&self, bpm: u32) {
        self.bpm.store(bpm.clamp(30, 300), Ordering::Relaxed);
    }

    pub fn get_bpm(&self) -> u32 {
        self.bpm.load(Ordering::Relaxed)
    }
}

pub static GLOBAL_STATE: OnceLock<EngineState> = OnceLock::new();

/// True when this device is a Follower (client) in a sync session.
/// While true, Host owns tempo and transport; local UI may only change mixer.
pub fn is_follower_mode() -> bool {
    crate::sync::shared().mode.load(Ordering::SeqCst) == crate::sync::MODE_CLIENT
}

pub fn state() -> &'static EngineState {
    GLOBAL_STATE.get_or_init(EngineState::new)
}
