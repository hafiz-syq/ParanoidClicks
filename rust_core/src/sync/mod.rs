//! Multi-user sync engine: LAN UDP discovery + WebSocket state/clock sync.

pub mod client;
pub mod clock;
pub mod host;
pub mod manager;
pub mod protocol;

use clock::ClockEstimator;
use protocol::*;
use std::sync::atomic::{AtomicBool, AtomicU8, Ordering};
use std::sync::{Arc, Mutex, OnceLock};
use tokio::sync::broadcast;

pub const MODE_STANDALONE: u8 = 0;
pub const MODE_HOST: u8 = 1;
pub const MODE_CLIENT: u8 = 2;

#[derive(Clone, Debug)]
pub struct ConnectedPeer {
    pub id: String,
    pub name: String,
    pub address: String,
    pub ping_ms: f64,
    pub is_host: bool,
}

#[derive(Clone, Debug)]
pub struct DiscoveredHost {
    pub device_id: String,
    pub device_name: String,
    pub ip: String,
    pub ws_port: u16,
}

#[derive(Clone, Debug)]
pub struct SyncStatus {
    pub mode: String,
    pub running: bool,
    pub connected: bool,
    pub host_url: String,
    pub local_ip: String,
    pub clock_offset_ms: f64,
    pub rtt_ms: f64,
    pub peer_count: u32,
    pub bpm: u32,
    pub numerator: u8,
    pub denominator: u8,
    pub subdivision: u8,
    pub is_playing: bool,
    pub active_song_title: String,
}

pub struct SharedSync {
    pub mode: AtomicU8,
    pub connected: AtomicBool,
    pub host_url: Mutex<String>,
    pub local_ip: Mutex<String>,
    pub clock: Mutex<ClockEstimator>,
    pub peers: Mutex<Vec<ConnectedPeer>>,
    pub hosts: Mutex<Vec<DiscoveredHost>>,
    pub tx: Mutex<Option<broadcast::Sender<String>>>,
    pub rt: Mutex<Option<tokio::runtime::Handle>>,
    pub device_id: Mutex<String>,
    pub device_name: Mutex<String>,
    pub active_song_title: Mutex<String>,
}

impl SharedSync {
    fn new() -> Self {
        Self {
            mode: AtomicU8::new(MODE_STANDALONE),
            connected: AtomicBool::new(false),
            host_url: Mutex::new(String::new()),
            local_ip: Mutex::new(String::new()),
            clock: Mutex::new(ClockEstimator::default()),
            peers: Mutex::new(Vec::new()),
            hosts: Mutex::new(Vec::new()),
            tx: Mutex::new(None),
            rt: Mutex::new(None),
            device_id: Mutex::new(String::new()),
            device_name: Mutex::new(String::new()),
            active_song_title: Mutex::new(String::new()),
        }
    }

    pub fn send(&self, text: &str) {
        if let Some(tx) = self.tx.lock().unwrap().as_ref() {
            let _ = tx.send(text.to_string());
        }
    }

    pub fn is_host(&self) -> bool {
        self.mode.load(Ordering::SeqCst) == MODE_HOST
    }
}

pub fn shared() -> &'static Arc<SharedSync> {
    static SHARED: OnceLock<Arc<SharedSync>> = OnceLock::new();
    SHARED.get_or_init(|| Arc::new(SharedSync::new()))
}

pub fn mode_name(mode: u8) -> &'static str {
    match mode {
        MODE_HOST => "host",
        MODE_CLIENT => "client",
        _ => "standalone",
    }
}

/// Build a SyncState message from GLOBAL_STATE.
pub fn state_message(title: &str, playing_override: Option<bool>) -> SyncMessage {
    let st = crate::state::state();
    SyncMessage::SyncState {
        bpm: st.get_bpm(),
        numerator: st.numerator.load(Ordering::Relaxed),
        denominator: st.denominator.load(Ordering::Relaxed),
        subdivision: st.subdivision.load(Ordering::Relaxed),
        active_song_title: title.to_string(),
        is_playing: playing_override.unwrap_or_else(|| st.is_playing.load(Ordering::Relaxed)),
    }
}
