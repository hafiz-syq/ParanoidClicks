//! Native MIDI output controller.
//!
//! Desktop: real `midir` output connection.
//! Android: safe stub (MIDI is handled by Flutter `flutter_midi_command`).
#![allow(dead_code)]

pub const MIDI_CLOCK: u8 = 0xF8;
pub const MIDI_START: u8 = 0xFA;
pub const MIDI_STOP: u8 = 0xFC;

#[cfg(not(target_os = "android"))]
mod imp {
    use super::{MIDI_CLOCK, MIDI_START, MIDI_STOP};
    use midir::{MidiOutput, MidiOutputConnection};

    pub struct MidiController {
        conn: Option<MidiOutputConnection>,
    }

    impl MidiController {
        pub fn new() -> Self {
            Self { conn: None }
        }

        /// Names of all available MIDI output ports.
        pub fn list_outputs(&self) -> Vec<String> {
            let Ok(out) = MidiOutput::new("ParanoidClicks") else {
                return Vec::new();
            };
            out.ports()
                .iter()
                .filter_map(|p| out.port_name(p).ok())
                .collect()
        }

        pub fn connect(&mut self, port_name: &str) -> Result<(), String> {
            let out = MidiOutput::new("ParanoidClicks").map_err(|e| e.to_string())?;
            let port = out
                .ports()
                .into_iter()
                .find(|p| out.port_name(p).map(|n| n == port_name).unwrap_or(false))
                .ok_or_else(|| format!("MIDI port not found: {port_name}"))?;
            let conn = out
                .connect(&port, "ParanoidClicks Out")
                .map_err(|e| e.to_string())?;
            self.conn = Some(conn);
            Ok(())
        }

        pub fn disconnect(&mut self) {
            if let Some(conn) = self.conn.take() {
                let _ = conn.close();
            }
        }

        pub fn send(&mut self, bytes: &[u8]) {
            if let Some(conn) = self.conn.as_mut() {
                let _ = conn.send(bytes);
            }
        }

        pub fn send_clock(&mut self) {
            self.send(&[MIDI_CLOCK]);
        }

        pub fn send_start(&mut self) {
            self.send(&[MIDI_START]);
        }

        pub fn send_stop(&mut self) {
            self.send(&[MIDI_STOP]);
        }

        /// Program Change: status `0xC0 | channel`, data `program`.
        pub fn send_program_change(&mut self, channel: u8, program: u8) {
            let ch = channel.clamp(1, 16) - 1;
            let prog = program.min(127);
            self.send(&[0xC0 | ch, prog]);
        }
    }

    impl Default for MidiController {
        fn default() -> Self {
            Self::new()
        }
    }
}

#[cfg(target_os = "android")]
mod imp {
    /// Android stub: MIDI output is handled by `flutter_midi_command`.
    pub struct MidiController;

    impl MidiController {
        pub fn new() -> Self {
            Self
        }

        pub fn list_outputs(&self) -> Vec<String> {
            Vec::new()
        }

        pub fn connect(&mut self, _port_name: &str) -> Result<(), String> {
            Err("Handled by Flutter MIDI plugin on Android".to_string())
        }

        pub fn disconnect(&mut self) {}

        pub fn send(&mut self, _bytes: &[u8]) {}

        pub fn send_clock(&mut self) {}

        pub fn send_start(&mut self) {}

        pub fn send_stop(&mut self) {}

        pub fn send_program_change(&mut self, _channel: u8, _program: u8) {}
    }

    impl Default for MidiController {
        fn default() -> Self {
            Self::new()
        }
    }
}

pub use imp::MidiController;
