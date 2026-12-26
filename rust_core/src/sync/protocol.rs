//! Sync message protocol (JSON over UDP discovery + WebSocket transport).

use serde::{Deserialize, Serialize};
use std::time::{SystemTime, UNIX_EPOCH};

pub const UDP_PORT: u16 = 45454;
pub const WS_PORT: u16 = 45455;
/// Lead time before a scheduled start so all devices begin together.
pub const START_LEAD_MS: u64 = 150;

/// Current wall-clock time in milliseconds (Unix epoch).
pub fn now_ms() -> u64 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|d| d.as_millis() as u64)
        .unwrap_or(0)
}

/// Every message exchanged between Host and Follower.
#[derive(Serialize, Deserialize, Clone, Debug)]
#[serde(tag = "type", rename_all = "snake_case")]
pub enum SyncMessage {
    DiscoveryBeacon {
        device_id: String,
        device_name: String,
        ws_port: u16,
    },
    Ping {
        t1: u64,
    },
    Pong {
        t1: u64,
        t2: u64,
        t3: u64,
    },
    SyncState {
        bpm: u32,
        numerator: u8,
        denominator: u8,
        subdivision: u8,
        active_song_title: String,
        is_playing: bool,
    },
    ScheduledStart {
        target_host_timestamp_ms: u64,
    },
    Join {
        device_id: String,
        device_name: String,
    },
}

impl SyncMessage {
    pub fn to_json(&self) -> String {
        serde_json::to_string(self).unwrap_or_default()
    }

    pub fn from_json(text: &str) -> Option<Self> {
        serde_json::from_str(text).ok()
    }
}
