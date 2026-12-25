use std::sync::atomic::{AtomicBool, AtomicU32, AtomicU8, Ordering};
use std::sync::OnceLock;

pub struct EngineState {
    pub is_playing: AtomicBool,
    pub bpm_x100: AtomicU32,      // Contoh: 120.50 BPM disimpan sebagai 12050
    pub numerator: AtomicU8,      // Contoh: 4 untuk 4/4
    pub denominator: AtomicU8,    // Contoh: 4 untuk 4/4
    pub subdivision: AtomicU8,    // 0=Quarter, 1=Eighth, 2=Triplet, 3=Sixteenth, 4=DottedEighth
    pub current_beat: AtomicU8,   // Ketukan aktif saat ini (0-indexed)
    pub click_volume_pct: AtomicU8,
    pub track_volume_pct: AtomicU8,
    pub split_pan_foh: AtomicBool, // true = Click di L, Track di R
}

impl EngineState {
    pub fn new() -> Self {
        Self {
            is_playing: AtomicBool::new(false),
            bpm_x100: AtomicU32::new(12000),
            numerator: AtomicU8::new(4),
            denominator: AtomicU8::new(4),
            subdivision: AtomicU8::new(0),
            current_beat: AtomicU8::new(0),
            click_volume_pct: AtomicU8::new(85),
            track_volume_pct: AtomicU8::new(80),
            split_pan_foh: AtomicBool::new(false),
        }
    }

    pub fn set_bpm(&self, bpm: f32) {
        let clamped = bpm.clamp(30.0, 300.0);
        self.bpm_x100.store((clamped * 100.0) as u32, Ordering::Relaxed);
    }

    pub fn get_bpm(&self) -> f32 {
        self.bpm_x100.load(Ordering::Relaxed) as f32 / 100.0
    }
}

pub static GLOBAL_STATE: OnceLock<EngineState> = OnceLock::new();

pub fn state() -> &'static EngineState {
    GLOBAL_STATE.get_or_init(EngineState::new)
}
