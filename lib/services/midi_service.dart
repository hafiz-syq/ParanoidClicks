import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter_midi_command/flutter_midi_command.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../src/rust/api.dart';

/// MIDI OUT service: 24 PPQN Timing Clock, Start/Stop, Program Change.
///
/// Polls `get_midi_sync_state()` from the Rust audio thread and relays the
/// pulses to the selected USB-OTG / Bluetooth MIDI output device.
class MidiService extends ChangeNotifier {
  MidiService._();

  static final MidiService instance = MidiService._();

  static const _enabledKey = 'pc_midi_enabled_v1';
  static const _channelKey = 'pc_midi_channel_v1';
  static const _deviceKey = 'pc_midi_device_v1';
  static const int _clock = 0xF8;
  static const int _start = 0xFA;
  static const int _stop = 0xFC;

  final MidiCommand _midi = MidiCommand();
  bool _enabled = false;
  int _channel = 1;
  bool _initialized = false;
  String? _connectedDeviceId;
  List<MidiDevice> _devices = const [];
  Timer? _clockTimer;
  int _lastClock = 0;
  int _lastEvent = 0;
  bool _polling = false;

  bool get enabled => _enabled;
  int get channel => _channel;
  List<MidiDevice> get devices => _devices;
  String? get connectedDeviceId => _connectedDeviceId;

  Future<void> init() async {
    if (_initialized) return;
    _initialized = true;
    final prefs = await SharedPreferences.getInstance();
    _enabled = prefs.getBool(_enabledKey) ?? false;
    _channel = (prefs.getInt(_channelKey) ?? 1).clamp(1, 16);
    _connectedDeviceId = prefs.getString(_deviceKey);
    if (_enabled) _startClock();
    notifyListeners();
  }

  Future<void> setEnabled(bool value) async {
    if (_enabled == value) return;
    _enabled = value;
    final prefs = await SharedPreferences.getInstance();
    await prefs.setBool(_enabledKey, value);
    if (value) {
      _startClock();
    } else {
      _clockTimer?.cancel();
      _clockTimer = null;
      _send(const [_stop]);
    }
    notifyListeners();
  }

  Future<void> setChannel(int ch) async {
    _channel = ch.clamp(1, 16);
    final prefs = await SharedPreferences.getInstance();
    await prefs.setInt(_channelKey, _channel);
    notifyListeners();
  }

  /// Scan USB-OTG and Bluetooth MIDI output devices.
  Future<void> scanDevices() async {
    try {
      final found = await _midi.devices ?? <MidiDevice>[];
      _devices = found;
      final saved = _connectedDeviceId;
      if (saved != null) {
        var still = false;
        for (final d in found) {
          if (d.id == saved && d.connected) still = true;
        }
        if (!still) _connectedDeviceId = null;
      }
      notifyListeners();
    } catch (_) {}
  }

  Future<void> connect(MidiDevice device) async {
    try {
      if (_connectedDeviceId != null) {
        for (final d in _devices) {
          if (d.connected) _midi.disconnectDevice(d);
        }
      }
      await _midi.connectToDevice(device);
      _connectedDeviceId = device.id;
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_deviceKey, device.id);
      notifyListeners();
    } catch (_) {}
  }

  Future<void> disconnect() async {
    for (final d in _devices) {
      if (d.connected || d.id == _connectedDeviceId) {
        _midi.disconnectDevice(d);
      }
    }
    _connectedDeviceId = null;
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(_deviceKey);
    notifyListeners();
  }

  /// Send Program Change `0xC0 | (channel - 1)` + program (0-127).
  void sendProgramChange(int? program) {
    if (program == null || program < 0 || program > 127) return;
    _send([0xC0 | (_channel - 1), program]);
  }

  void _send(List<int> bytes) {
    if (!_enabled || _connectedDeviceId == null) return;
    try {
      _midi.sendData(
        Uint8List.fromList(bytes),
        deviceId: _connectedDeviceId,
      );
    } catch (_) {}
  }

  void _startClock() {
    _clockTimer?.cancel();
    _lastClock = 0;
    _lastEvent = 0;
    _clockTimer = Timer.periodic(
      const Duration(milliseconds: 5),
      (_) => _pollClock(),
    );
  }

  Future<void> _pollClock() async {
    if (_polling) return;
    _polling = true;
    try {
      final st = getMidiSyncState();
      if (st.midiTransportEvent != _lastEvent) {
        _lastEvent = st.midiTransportEvent;
        if (st.midiTransportEvent == 1) {
          _send(const [_start]);
          _lastClock = st.midiClockCounter;
        } else if (st.midiTransportEvent == 2) {
          _send(const [_stop]);
          _lastClock = st.midiClockCounter;
        }
      }
      if (st.midiClockCounter != _lastClock) {
        final delta = (st.midiClockCounter - _lastClock) & 0xFFFFFFFF;
        _lastClock = st.midiClockCounter;
        final pulses = delta > 32 ? 1 : delta;
        for (var i = 0; i < pulses; i++) {
          _send(const [_clock]);
        }
      }
    } catch (_) {
    } finally {
      _polling = false;
    }
  }
}
