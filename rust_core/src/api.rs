use crate::audio::engine;
use crate::state::{is_follower_mode as follower_mode, state};
use crate::sync::{manager, ConnectedPeer, DiscoveredHost, SyncStatus};
use std::sync::atomic::Ordering;

pub fn init_engine() -> String {
    let _ = state();
    "ParanoidClicks Rust Core Ready".to_string()
}

/// True when this device is a Follower (locked to Host).
#[flutter_rust_bridge::frb(sync)]
pub fn is_follower_mode() -> bool {
    follower_mode()
}

/// Start the audio stream and begin playback from beat 0.
pub fn start_engine() -> Result<(), String> {
    if follower_mode() {
        return Err("Controlled by Host".to_string());
    }
    engine::start_engine()?;
    let st = state();
    st.current_beat.store(0, Ordering::SeqCst);
    st.is_playing.store(true, Ordering::SeqCst);
    Ok(())
}

/// Stop playback and release the audio stream.
pub fn stop_engine() -> Result<(), String> {
    if follower_mode() {
        return Err("Controlled by Host".to_string());
    }
    let st = state();
    st.is_playing.store(false, Ordering::SeqCst);
    st.current_beat.store(0, Ordering::SeqCst);
    engine::stop_engine()
}

pub fn set_playing(playing: bool) {
    if follower_mode() {
        return;
    }
    if playing {
        let _ = start_engine();
    } else {
        let _ = stop_engine();
    }
}

pub fn is_playing() -> bool {
    state().is_playing.load(Ordering::SeqCst)
}

/// Set BPM as an integer (30..300). Ignored while Follower.
pub fn set_bpm(bpm: u32) {
    if follower_mode() {
        return;
    }
    state().set_bpm(bpm);
}

/// Get BPM as an integer (30..300).
pub fn get_bpm() -> u32 {
    state().get_bpm()
}

pub fn set_time_signature(numerator: u8, denominator: u8) {
    if follower_mode() {
        return;
    }
    state().numerator.store(numerator.max(1), Ordering::SeqCst);
    state().denominator.store(denominator.max(1), Ordering::SeqCst);
}

pub fn set_subdivision(subdivision: u8) {
    if follower_mode() {
        return;
    }
    state().subdivision.store(subdivision.min(4), Ordering::Relaxed);
}

#[flutter_rust_bridge::frb(sync)]
pub fn get_current_beat() -> u8 {
    state().current_beat.load(Ordering::Relaxed)
}

/// Monotonic counter that increments on every new beat/downbeat.
#[flutter_rust_bridge::frb(sync)]
pub fn get_beat_tick_counter() -> u32 {
    state().beat_tick_counter.load(Ordering::Relaxed)
}

pub fn set_mixer(click_vol: u8, track_vol: u8, split_pan_foh: bool) {
    state().click_volume_pct.store(click_vol.min(100), Ordering::Relaxed);
    state().track_volume_pct.store(track_vol.min(100), Ordering::Relaxed);
    state().split_pan_foh.store(split_pan_foh, Ordering::Relaxed);
}

/// Decode a backing track file (WAV/OGG/MP3) in a background thread.
pub fn load_backing_track(file_path: String) -> anyhow::Result<()> {
    crate::audio::track_player::load(file_path)
}

/// Release the loaded backing track.
pub fn unload_backing_track() {
    crate::audio::track_player::unload();
}

// ---------------------------------------------------------------------------
// MIDI sync API (Tahap 4)
// ---------------------------------------------------------------------------

/// Snapshot of the audio-thread MIDI clock and transport transition.
#[derive(Clone, Copy, Debug)]
pub struct MidiSyncState {
    pub midi_clock_counter: u32,
    pub midi_transport_event: u8,
}

/// Read the 24 PPQN pulse counter and the last transport event
/// (0=None, 1=Start 0xFA, 2=Stop 0xFC).
#[flutter_rust_bridge::frb(sync)]
pub fn get_midi_sync_state() -> MidiSyncState {
    let st = state();
    MidiSyncState {
        midi_clock_counter: st.midi_clock_counter.load(Ordering::Relaxed),
        midi_transport_event: st.midi_transport_event.load(Ordering::Relaxed),
    }
}

// ---------------------------------------------------------------------------
// Multi-user sync API (Tahap 2)
// ---------------------------------------------------------------------------

/// Start as Host: UDP beacon + WebSocket server on ports 45454 / 45455.
pub fn start_host(device_name: String) -> Result<(), String> {
    manager::start_host(device_name)
}

/// Join as Follower via UDP auto-discovery on the local network.
pub fn start_client_lan(device_name: String) -> Result<(), String> {
    manager::start_client_lan(device_name)
}

/// Join as Follower to a manual remote URL (ws://host:port).
pub fn start_client_remote(device_name: String, url: String) -> Result<(), String> {
    manager::start_client_remote(device_name, url)
}

/// Stop any active sync session and return to standalone mode.
pub fn stop_sync() {
    manager::stop_sync();
}

pub fn get_sync_status() -> SyncStatus {
    manager::get_sync_status()
}

pub fn get_connected_peers() -> Vec<ConnectedPeer> {
    manager::get_connected_peers()
}

/// LAN hosts discovered through UDP beacons.
pub fn get_discovered_hosts() -> Vec<DiscoveredHost> {
    manager::get_discovered_hosts()
}

/// Host: broadcast BPM/time signature/subdivision/song to all followers.
pub fn broadcast_state(active_song_title: String) -> Result<(), String> {
    manager::broadcast_state(active_song_title)
}

/// Start transport (Host: scheduled start +150 ms; others: immediate).
pub fn start_transport() -> Result<(), String> {
    manager::start_transport()
}

/// Stop transport (Host: broadcast stop; others: local stop).
pub fn stop_transport() -> Result<(), String> {
    manager::stop_transport()
}
