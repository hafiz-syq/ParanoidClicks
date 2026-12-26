use crate::audio::engine;
use crate::state::state;
use std::sync::atomic::Ordering;

pub fn init_engine() -> String {
    let _ = state();
    "ParanoidClicks Rust Core Ready".to_string()
}

/// Start the audio stream and begin playback from beat 0.
pub fn start_engine() -> Result<(), String> {
    engine::start_engine()?;
    let st = state();
    st.current_beat.store(0, Ordering::SeqCst);
    st.is_playing.store(true, Ordering::SeqCst);
    Ok(())
}

/// Stop playback and release the audio stream.
pub fn stop_engine() -> Result<(), String> {
    let st = state();
    st.is_playing.store(false, Ordering::SeqCst);
    st.current_beat.store(0, Ordering::SeqCst);
    engine::stop_engine()
}

pub fn set_playing(playing: bool) {
    if playing {
        let _ = start_engine();
    } else {
        let _ = stop_engine();
    }
}

pub fn is_playing() -> bool {
    state().is_playing.load(Ordering::SeqCst)
}

/// Set BPM as an integer (30..300).
pub fn set_bpm(bpm: u32) {
    state().set_bpm(bpm);
}

/// Get BPM as an integer (30..300).
pub fn get_bpm() -> u32 {
    state().get_bpm()
}

pub fn set_time_signature(numerator: u8, denominator: u8) {
    state().numerator.store(numerator.max(1), Ordering::SeqCst);
    state().denominator.store(denominator.max(1), Ordering::SeqCst);
}

pub fn set_subdivision(subdivision: u8) {
    state().subdivision.store(subdivision.min(4), Ordering::Relaxed);
}

#[flutter_rust_bridge::frb(sync)]
pub fn get_current_beat() -> u8 {
    state().current_beat.load(Ordering::Relaxed)
}

/// Monotonic counter that increments on every new beat/downbeat.
/// Read synchronously from the UI ticker so no beat is ever missed.
#[flutter_rust_bridge::frb(sync)]
pub fn get_beat_tick_counter() -> u32 {
    state().beat_tick_counter.load(Ordering::Relaxed)
}

pub fn set_mixer(click_vol: u8, track_vol: u8, split_pan_foh: bool) {
    state().click_volume_pct.store(click_vol.min(100), Ordering::Relaxed);
    state().track_volume_pct.store(track_vol.min(100), Ordering::Relaxed);
    state().split_pan_foh.store(split_pan_foh, Ordering::Relaxed);
}
