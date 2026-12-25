use crate::state::state;
use std::sync::atomic::Ordering;

pub fn init_engine() -> String {
    let _ = state();
    "ParanoidClicks Rust Core Ready".to_string()
}

pub fn set_playing(playing: bool) {
    state().is_playing.store(playing, Ordering::SeqCst);
    if !playing {
        state().current_beat.store(0, Ordering::SeqCst);
    }
}

pub fn is_playing() -> bool {
    state().is_playing.load(Ordering::SeqCst)
}

pub fn set_bpm(bpm: f32) {
    state().set_bpm(bpm);
}

pub fn get_bpm() -> f32 {
    state().get_bpm()
}

pub fn set_time_signature(numerator: u8, denominator: u8) {
    state().numerator.store(numerator.max(1), Ordering::SeqCst);
    state().denominator.store(denominator.max(1), Ordering::SeqCst);
}

pub fn get_current_beat() -> u8 {
    state().current_beat.load(Ordering::Relaxed)
}

pub fn set_mixer(click_vol: u8, track_vol: u8, split_pan_foh: bool) {
    state().click_volume_pct.store(click_vol.min(100), Ordering::Relaxed);
    state().track_volume_pct.store(track_vol.min(100), Ordering::Relaxed);
    state().split_pan_foh.store(split_pan_foh, Ordering::Relaxed);
}
