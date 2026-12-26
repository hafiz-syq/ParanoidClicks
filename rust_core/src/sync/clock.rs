//! NTP-lite clock offset estimation and precise start scheduler.

use crate::sync::protocol::now_ms;
use std::time::Duration;

/// Keeps the sample with the lowest round-trip time (best offset estimate).
#[derive(Clone, Copy, Default)]
pub struct ClockEstimator {
    best_rtt_ms: f64,
    offset_ms: f64,
    has_sample: bool,
}

impl ClockEstimator {
    /// Feed one Ping/Pong round: t1 send, t2 host recv, t3 host send, t4 recv.
    pub fn add_sample(&mut self, t1: u64, t2: u64, t3: u64, t4: u64) {
        let rtt = (t4 as f64 - t1 as f64) - (t3 as f64 - t2 as f64);
        if rtt < 0.0 {
            return;
        }
        // host_clock - follower_clock
        let offset = ((t2 as f64 - t1 as f64) + (t3 as f64 - t4 as f64)) / 2.0;
        if !self.has_sample || rtt < self.best_rtt_ms {
            self.best_rtt_ms = rtt;
            self.offset_ms = offset;
            self.has_sample = true;
        }
    }

    pub fn offset_ms(&self) -> f64 {
        self.offset_ms
    }

    pub fn rtt_ms(&self) -> f64 {
        if self.has_sample {
            self.best_rtt_ms
        } else {
            0.0
        }
    }

    pub fn reset(&mut self) {
        *self = Self::default();
    }
}

/// Run `action` at the exact local millisecond. Sleeps, then spins for the
/// final ~2 ms so the callback fires at the target millisecond.
pub async fn run_at_local_ms(local_target_ms: f64, action: impl FnOnce()) {
    loop {
        let remaining = local_target_ms - now_ms() as f64;
        if remaining <= 0.0 {
            break;
        }
        if remaining > 2.0 {
            tokio::time::sleep(Duration::from_millis((remaining - 1.0) as u64)).await;
        } else {
            std::thread::yield_now();
        }
    }
    action();
}

/// Host: run the local start at a host-clock timestamp (offset 0).
pub fn spawn_local_start(target_host_ms: u64, offset_ms: f64) {
    let Some(handle) = super::shared().rt.lock().unwrap().clone() else {
        return;
    };
    handle.spawn(async move {
        let local_target = target_host_ms as f64 - offset_ms;
        run_at_local_ms(local_target, || {
            let st = crate::state::state();
            st.current_beat.store(0, std::sync::atomic::Ordering::SeqCst);
            st.is_playing.store(true, std::sync::atomic::Ordering::SeqCst);
        })
        .await;
    });
}

/// Follower: open the audio stream, then start at the host-clock target.
pub async fn client_schedule_start(target_host_ms: u64) {
    let offset = super::shared().clock.lock().unwrap().offset_ms();
    let _ = tokio::task::spawn_blocking(|| crate::audio::engine::start_engine()).await;
    let local_target = target_host_ms as f64 - offset;
    run_at_local_ms(local_target, || {
        let st = crate::state::state();
        st.current_beat.store(0, std::sync::atomic::Ordering::SeqCst);
        st.is_playing.store(true, std::sync::atomic::Ordering::SeqCst);
    })
    .await;
}
