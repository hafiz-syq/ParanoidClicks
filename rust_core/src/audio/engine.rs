//! Audio engine lifecycle (control thread only, never the audio callback).

use crate::audio::platform;
use crate::audio::track_player;
use std::sync::mpsc;
use std::sync::Mutex;
use std::thread::{self, JoinHandle};

struct EngineHandle {
    stop_tx: mpsc::Sender<()>,
    thread: Option<JoinHandle<()>>,
}

static ENGINE: Mutex<Option<EngineHandle>> = Mutex::new(None);

/// Start the audio output stream if it is not running yet.
pub fn start_engine() -> Result<(), String> {
    let mut guard = ENGINE
        .lock()
        .map_err(|_| "Audio engine lock poisoned".to_string())?;
    if guard.is_some() {
        return Ok(());
    }

    let (stop_tx, stop_rx) = mpsc::channel::<()>();
    let (ready_tx, ready_rx) = mpsc::channel::<Result<(), String>>();

    let thread = thread::Builder::new()
        .name("paranoid-clicks-audio".to_string())
        .spawn(move || {
            if let Err(err) = platform::run_stream(stop_rx, ready_tx) {
                eprintln!("ParanoidClicks audio engine stopped with error: {err}");
            }
        })
        .map_err(|e| format!("Failed to spawn audio thread: {e}"))?;

    let ready = ready_rx
        .recv()
        .map_err(|_| "Audio thread exited before starting".to_string())?;

    match ready {
        Ok(()) => {
            *guard = Some(EngineHandle {
                stop_tx,
                thread: Some(thread),
            });
            Ok(())
        }
        Err(err) => {
            let _ = thread.join();
            Err(err)
        }
    }
}

/// Stop the audio output stream if it is running.
pub fn stop_engine() -> Result<(), String> {
    let handle = {
        let mut guard = ENGINE
            .lock()
            .map_err(|_| "Audio engine lock poisoned".to_string())?;
        guard.take()
    };

    if let Some(mut handle) = handle {
        let _ = handle.stop_tx.send(());
        if let Some(thread) = handle.thread.take() {
            let _ = thread.join();
        }
    }
    // Fresh audio stream on next start: rewind backing track to frame 0.
    track_player::request_reset();
    Ok(())
}
