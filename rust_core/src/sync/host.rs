//! Host side: UDP broadcast beacon + WebSocket server (state relay, ping).

use super::protocol::*;
use super::*;
use futures_util::{SinkExt, StreamExt};
use std::net::SocketAddr;
use std::time::Duration;
use tokio::net::{TcpListener, TcpStream, UdpSocket};
use tokio_tungstenite::accept_async;
use tokio_tungstenite::tungstenite::Message as WsMessage;

pub async fn run(sh: Arc<SharedSync>) -> Result<(), String> {
    let listener = TcpListener::bind(("0.0.0.0", WS_PORT))
        .await
        .map_err(|e| format!("WS bind {WS_PORT} failed: {e}"))?;
    let udp = UdpSocket::bind(("0.0.0.0", 0))
        .await
        .map_err(|e| format!("UDP beacon bind failed: {e}"))?;
    udp.set_broadcast(true)
        .map_err(|e| format!("UDP broadcast failed: {e}"))?;

    let sh_beacon = sh.clone();
    tokio::spawn(async move { beacon_loop(sh_beacon, udp).await });
    tokio::spawn(async move { accept_loop(sh, listener).await });
    Ok(())
}

async fn beacon_loop(sh: Arc<SharedSync>, udp: UdpSocket) {
    let beacon = SyncMessage::DiscoveryBeacon {
        device_id: sh.device_id.lock().unwrap().clone(),
        device_name: sh.device_name.lock().unwrap().clone(),
        ws_port: WS_PORT,
    }
    .to_json();
    let target = format!("255.255.255.255:{UDP_PORT}");
    loop {
        let _ = udp.send_to(beacon.as_bytes(), &target).await;
        tokio::time::sleep(Duration::from_millis(600)).await;
    }
}

async fn accept_loop(sh: Arc<SharedSync>, listener: TcpListener) {
    loop {
        let Ok((stream, addr)) = listener.accept().await else {
            continue;
        };
        let sh = sh.clone();
        tokio::spawn(async move {
            let _ = handle_conn(sh, stream, addr).await;
        });
    }
}

async fn handle_conn(sh: Arc<SharedSync>, stream: TcpStream, addr: SocketAddr) -> Result<(), String> {
    let ws = accept_async(stream).await.map_err(|e| e.to_string())?;
    let (mut sink, mut source) = ws.split();
    let tx = sh
        .tx
        .lock()
        .unwrap()
        .clone()
        .ok_or_else(|| "host broadcast channel missing".to_string())?;
    let mut rx = tx.subscribe();
    let peer_id = format!("{}:{}", addr.ip(), addr.port());
    let default_name = format!("FOLLOWER-{}", sh.peers.lock().unwrap().len() + 1);
    sh.peers.lock().unwrap().push(ConnectedPeer {
        id: peer_id.clone(),
        name: default_name,
        address: addr.ip().to_string(),
        ping_ms: 0.0,
        is_host: false,
    });

    let mut ping_timer = tokio::time::interval(Duration::from_secs(2));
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
                                SyncMessage::Pong { t1, .. } => {
                                    let rtt = now_ms().saturating_sub(t1) as f64;
                                    if let Some(p) = sh.peers.lock().unwrap().iter_mut().find(|p| p.id == peer_id) {
                                        p.ping_ms = rtt;
                                    }
                                }
                                SyncMessage::Join { device_name, .. } => {
                                    if let Some(p) = sh.peers.lock().unwrap().iter_mut().find(|p| p.id == peer_id) {
                                        p.name = device_name;
                                    }
                                    let title = sh.active_song_title.lock().unwrap().clone();
                                    let state = state_message(&title, None).to_json();
                                    let _ = sink.send(WsMessage::Text(state.into())).await;
                                }
                                _ => {}
                            }
                        }
                    }
                    Some(Ok(WsMessage::Ping(p))) => { let _ = sink.send(WsMessage::Pong(p)).await; }
                    Some(Ok(WsMessage::Close(_))) | None | Some(Err(_)) => break,
                    _ => {}
                }
            }
            broadcast = rx.recv() => {
                if let Ok(text) = broadcast {
                    if sink.send(WsMessage::Text(text.into())).await.is_err() {
                        break;
                    }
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
    sh.peers.lock().unwrap().retain(|p| p.id != peer_id);
    Ok(())
}
