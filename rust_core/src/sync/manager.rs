//! Sync lifecycle and helpers called by the Flutter API layer.

use super::clock;
use super::protocol::*;
use super::*;
use crate::audio::engine as audio_engine;
use crate::state::state;
use std::net::UdpSocket as StdUdpSocket;
use std::sync::atomic::Ordering;
use std::sync::mpsc as std_mpsc;
use std::sync::Mutex as StdMutex;
use std::thread::{self, JoinHandle};

struct SyncHandle {
    stop_tx: Option<tokio::sync::oneshot::Sender<()>>,
    thread: Option<JoinHandle<()>>,
}
static RUNTIME: StdMutex<Option<SyncHandle>> = StdMutex::new(None);

pub fn start_host(device_name: String) -> Result<(), String> {
    start_role(MODE_HOST, device_name, String::new())
}

pub fn start_client_lan(device_name: String) -> Result<(), String> {
    start_role(MODE_CLIENT, device_name, String::new())
}

pub fn start_client_remote(device_name: String, url: String) -> Result<(), String> {
    let url = url.trim().to_string();
    if url.is_empty() { return Err("Remote URL is empty".to_string()); }
    start_role(MODE_CLIENT, device_name, url)
}

fn start_role(mode: u8, device_name: String, remote_url: String) -> Result<(), String> {
    stop_sync();
    let sh = shared().clone();
    sh.mode.store(mode, Ordering::SeqCst);
    *sh.device_name.lock().unwrap() = device_name.clone();
    *sh.device_id.lock().unwrap() = format!("{}-{}", device_name, now_ms());
    *sh.local_ip.lock().unwrap() = local_ip();
    if mode == MODE_HOST {
        let (tx, _) = tokio::sync::broadcast::channel::<String>(64);
        *sh.tx.lock().unwrap() = Some(tx);
    }
    let (stop_tx, stop_rx) = tokio::sync::oneshot::channel::<()>();
    let (ready_tx, ready_rx) = std_mpsc::channel::<Result<(), String>>();
    let thread = thread::Builder::new()
        .name("paranoid-clicks-sync".to_string())
        .spawn(move || {
            let built = tokio::runtime::Builder::new_multi_thread()
                .worker_threads(2)
                .enable_all()
                .build();
            let rt = match built {
                Ok(rt) => rt,
                Err(e) => {
                    let _ = ready_tx.send(Err(format!("tokio runtime error: {e}")));
                    return;
                }
            };
            *shared().rt.lock().unwrap() = Some(rt.handle().clone());
            rt.block_on(async move {
                let result = match mode {
                    MODE_HOST => super::host::run(shared().clone()).await,
                    _ => super::client::run(shared().clone(), remote_url).await,
                };
                if let Err(e) = result {
                    let _ = ready_tx.send(Err(e));
                    return;
                }
                let _ = ready_tx.send(Ok(()));
                let _ = stop_rx.await;
            });
            *shared().rt.lock().unwrap() = None;
        })
        .map_err(|e| format!("spawn sync thread: {e}"))?;

    let ready = ready_rx.recv().map_err(|_| "Sync thread exited".to_string())?;
    match ready {
        Ok(()) => {
            *RUNTIME.lock().unwrap() = Some(SyncHandle {
                stop_tx: Some(stop_tx),
                thread: Some(thread),
            });
            Ok(())
        }
        Err(e) => {
            let _ = thread.join();
            reset_state();
            Err(e)
        }
    }
}

pub fn stop_sync() {
    if let Some(mut h) = RUNTIME.lock().unwrap().take() {
        if let Some(tx) = h.stop_tx.take() {
            let _ = tx.send(());
        }
        if let Some(t) = h.thread.take() {
            let _ = t.join();
        }
    }
    reset_state();
}

fn reset_state() {
    let sh = shared();
    sh.mode.store(MODE_STANDALONE, Ordering::SeqCst);
    sh.connected.store(false, Ordering::SeqCst);
    sh.peers.lock().unwrap().clear();
    sh.hosts.lock().unwrap().clear();
    sh.clock.lock().unwrap().reset();
    sh.host_url.lock().unwrap().clear();
    *sh.tx.lock().unwrap() = None;
    *sh.rt.lock().unwrap() = None;
}

fn local_ip() -> String {
    StdUdpSocket::bind("0.0.0.0:0")
        .and_then(|s| {
            s.connect("8.8.8.8:80")?;
            s.local_addr()
        })
        .map(|a| a.ip().to_string())
        .unwrap_or_else(|_| "0.0.0.0".to_string())
}

pub fn get_sync_status() -> SyncStatus {
    let sh = shared();
    let st = state();
    let (offset, rtt) = { let c = sh.clock.lock().unwrap(); (c.offset_ms(), c.rtt_ms()) };
    let mode = sh.mode.load(Ordering::SeqCst);
    SyncStatus {
        mode: mode_name(mode).to_string(),
        running: RUNTIME.lock().map(|g| g.is_some()).unwrap_or(false),
        connected: sh.connected.load(Ordering::SeqCst),
        host_url: sh.host_url.lock().unwrap().clone(),
        local_ip: sh.local_ip.lock().unwrap().clone(),
        clock_offset_ms: offset,
        rtt_ms: rtt,
        peer_count: sh.peers.lock().unwrap().len() as u32,
        bpm: st.get_bpm(),
        numerator: st.numerator.load(Ordering::Relaxed),
        denominator: st.denominator.load(Ordering::Relaxed),
        subdivision: st.subdivision.load(Ordering::Relaxed),
        is_playing: st.is_playing.load(Ordering::Relaxed),
        active_song_title: sh.active_song_title.lock().unwrap().clone(),
    }
}

pub fn get_connected_peers() -> Vec<ConnectedPeer> {
    shared().peers.lock().unwrap().clone()
}

pub fn get_discovered_hosts() -> Vec<DiscoveredHost> {
    shared().hosts.lock().unwrap().clone()
}

pub fn broadcast_state(active_song_title: String) -> Result<(), String> {
    let sh = shared();
    *sh.active_song_title.lock().unwrap() = active_song_title.clone();
    if sh.is_host() {
        sh.send(&state_message(&active_song_title, None).to_json());
    }
    Ok(())
}

pub fn start_transport() -> Result<(), String> {
    let sh = shared();
    if crate::state::is_follower_mode() {
        return Err("Controlled by Host".to_string());
    }
    if !sh.is_host() { return crate::api::start_engine(); }
    audio_engine::start_engine()?;
    let target = now_ms() + START_LEAD_MS;
    let title = sh.active_song_title.lock().unwrap().clone();
    sh.send(&state_message(&title, Some(true)).to_json());
    sh.send(&SyncMessage::ScheduledStart { target_host_timestamp_ms: target }.to_json());
    clock::spawn_local_start(target, 0.0);
    Ok(())
}

pub fn stop_transport() -> Result<(), String> {
    let sh = shared();
    if crate::state::is_follower_mode() {
        return Err("Controlled by Host".to_string());
    }
    if sh.is_host() {
        let title = sh.active_song_title.lock().unwrap().clone();
        let st = state();
        st.is_playing.store(false, Ordering::SeqCst);
        st.current_beat.store(0, Ordering::SeqCst);
        sh.send(&state_message(&title, Some(false)).to_json());
        audio_engine::stop_engine()
    } else {
        crate::api::stop_engine()
    }
}