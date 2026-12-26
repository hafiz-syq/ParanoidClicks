//! Follower side: UDP discovery listener + WebSocket client with clock ping.

use super::protocol::*;
use super::*;
use futures_util::{SinkExt, StreamExt};
use std::sync::atomic::Ordering;
use std::time::Duration;
use tokio::net::UdpSocket;
use tokio_tungstenite::connect_async;
use tokio_tungstenite::tungstenite::Message as WsMessage;

pub async fn run(sh: Arc<SharedSync>, remote_url: String) -> Result<(), String> {
    if remote_url.is_empty() {
        let udp = UdpSocket::bind(("0.0.0.0", UDP_PORT))
            .await
            .map_err(|e| format!("UDP listen {UDP_PORT} failed: {e}"))?;
        let sh_disc = sh.clone();
        tokio::spawn(async move { discovery_loop(sh_disc, udp).await });
        tokio::spawn(async move { lan_connect_loop(sh).await });
    } else {
        let url = if remote_url.starts_with("ws://") || remote_url.starts_with("wss://") {
            remote_url
        } else {
            format!("ws://{remote_url}")
        };
        tokio::spawn(async move { remote_loop(sh, url).await });
    }
    Ok(())
}

async fn discovery_loop(sh: Arc<SharedSync>, udp: UdpSocket) {
    let mut buf = [0u8; 1024];
    loop {
        let Ok((n, src)) = udp.recv_from(&mut buf).await else {
            continue;
        };
        let Ok(text) = std::str::from_utf8(&buf[..n]) else {
            continue;
        };
        if let Some(SyncMessage::DiscoveryBeacon {
            device_id,
            device_name,
            ws_port,
        }) = SyncMessage::from_json(text)
        {
            if device_id == *sh.device_id.lock().unwrap() {
                continue;
            }
            let ip = src.ip().to_string();
            let mut hosts = sh.hosts.lock().unwrap();
            if let Some(h) = hosts.iter_mut().find(|h| h.device_id == device_id) {
                h.device_name = device_name;
                h.ip = ip;
                h.ws_port = ws_port;
            } else {
                hosts.push(DiscoveredHost { device_id, device_name, ip, ws_port });
            }
        }
    }
}

async fn lan_connect_loop(sh: Arc<SharedSync>) {
    loop {
        let target = {
            let hosts = sh.hosts.lock().unwrap();
            hosts
                .first()
                .map(|h| (h.ip.clone(), h.ws_port, format!("ws://{}:{}", h.ip, h.ws_port)))
        };
        if let Some((ip, _, url)) = target {
            let _ = client_session(sh.clone(), url).await;
            // Drop the dead host so the next discovered host can be tried.
            sh.hosts.lock().unwrap().retain(|h| h.ip != ip);
            tokio::time::sleep(Duration::from_millis(500)).await;
        } else {
            tokio::time::sleep(Duration::from_millis(300)).await;
        }
    }
}

async fn remote_loop(sh: Arc<SharedSync>, url: String) {
    loop {
        let _ = client_session(sh.clone(), url.clone()).await;
        tokio::time::sleep(Duration::from_secs(2)).await;
    }
}

async fn client_session(sh: Arc<SharedSync>, url: String) -> bool {
    let Ok((ws, _)) = connect_async(&url).await else {
        return false;
    };
    let (mut sink, mut source) = ws.split();
    sh.connected.store(true, Ordering::SeqCst);
    *sh.host_url.lock().unwrap() = url.clone();
    sh.clock.lock().unwrap().reset();

    let join = SyncMessage::Join {
        device_id: sh.device_id.lock().unwrap().clone(),
        device_name: sh.device_name.lock().unwrap().clone(),
    }
    .to_json();
    if sink.send(WsMessage::Text(join.into())).await.is_err() {
        sh.connected.store(false, Ordering::SeqCst);
        return false;
    }
    let host_name = sh
        .hosts
        .lock()
        .unwrap()
        .iter()
        .find(|h| url.contains(&h.ip))
        .map(|h| h.device_name.clone())
        .unwrap_or_else(|| "HOST".to_string());
    {
        let mut peers = sh.peers.lock().unwrap();
        peers.clear();
        peers.push(ConnectedPeer {
            id: "host".to_string(),
            name: host_name,
            address: url.clone(),
            ping_ms: 0.0,
            is_host: true,
        });
    }

    let mut ping_timer = tokio::time::interval(Duration::from_millis(500));
    loop {
        tokio::select! {
            incoming = source.next() => {
                match incoming {
                    Some(Ok(WsMessage::Text(text))) => {
                        if let Some(msg) = SyncMessage::from_json(text.as_str()) {
                            match msg {
                                SyncMessage::Ping { t1 } => {
                                    let pong = SyncMessage::Pong { t1, t2: now_ms(), t3: now_ms() };
                                    let _ = sink.send(WsMessage::Text(pong.to_json().into())).await;
                                }
                                other => handle_message(&sh, other),
                            }
                        }
                    }
                    Some(Ok(WsMessage::Close(_))) | None | Some(Err(_)) => break,
                    _ => {}
                }
            }
            _ = ping_timer.tick() => {
                let ping = SyncMessage::Ping { t1: now_ms() }.to_json();
                if sink.send(WsMessage::Text(ping.into())).await.is_err() {
                    break;
                }
            }
        }
    }
    sh.connected.store(false, Ordering::SeqCst);
    sh.peers.lock().unwrap().clear();
    true
}

fn handle_message(sh: &Arc<SharedSync>, msg: SyncMessage) {
    match msg {
        SyncMessage::Pong { t1, t2, t3 } => {
            let rtt = {
                let mut c = sh.clock.lock().unwrap();
                c.add_sample(t1, t2, t3, now_ms());
                c.rtt_ms()
            };
            if let Some(p) = sh.peers.lock().unwrap().iter_mut().find(|p| p.is_host) {
                p.ping_ms = rtt;
            }
        }
        SyncMessage::SyncState {
            bpm,
            numerator,
            denominator,
            subdivision,
            active_song_title,
            is_playing,
        } => {
            let st = crate::state::state();
            st.set_bpm(bpm);
            st.numerator.store(numerator.max(1), Ordering::SeqCst);
            st.denominator.store(denominator.max(1), Ordering::SeqCst);
            st.subdivision.store(subdivision.min(4), Ordering::Relaxed);
            *sh.active_song_title.lock().unwrap() = active_song_title;
            if !is_playing {
                st.is_playing.store(false, Ordering::SeqCst);
                st.current_beat.store(0, Ordering::SeqCst);
                let _ = tokio::task::spawn_blocking(|| {
                    let _ = crate::audio::engine::stop_engine();
                });
            }
        }
        SyncMessage::ScheduledStart {
            target_host_timestamp_ms,
        } => {
            tokio::spawn(super::clock::client_schedule_start(target_host_timestamp_ms));
        }
        _ => {}
    }
}
