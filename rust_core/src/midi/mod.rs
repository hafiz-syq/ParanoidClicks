//! MIDI output support.
//!
//! Desktop uses `midir` natively; Android delegates MIDI output to the
//! Flutter plugin `flutter_midi_command`.

pub mod controller;
