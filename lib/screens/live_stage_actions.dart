part of 'live_stage_screen.dart';

mixin _LiveStageActions on _LiveStageBase {
  // VSync-driven: sync FFI read of beat_tick_counter (never misses a beat)
  // plus 0 ms-attack / ~90 ms exponential fade-out flash.
  void _onFrame(Duration elapsed) {
    final dtMs = (elapsed - _lastFrameElapsed).inMicroseconds / 1000.0;
    _lastFrameElapsed = elapsed;

    if (_isPlaying) {
      final tick = getBeatTickCounter();
      if (tick != _lastBeatTick) {
        _lastBeatTick = tick;
        final beat = getCurrentBeat();
        _beatFlash = 1.0;
        _beatFlashElapsedMs = 0.0;
        setState(() => _currentBeat = beat);
      } else if (_beatFlash > 0.0) {
        _beatFlashElapsedMs += dtMs;
        if (_beatFlashElapsedMs >= 90.0) {
          _beatFlash = 0.0;
        } else {
          _beatFlash = math.exp(-_beatFlashElapsedMs / 28.0);
        }
        setState(() {});
      }
    } else if (_beatFlash != 0.0) {
      setState(() => _beatFlash = 0.0);
    }

    _pollAccumMs += dtMs;
    if (_pollAccumMs >= 250.0) {
      _pollAccumMs = 0.0;
      _pollRemote();
    }
  }

  Future<void> _syncInitialState() async {
    try {
      await setBpm(bpm: _bpm);
      await setTimeSignature(numerator: _numerator, denominator: _denominator);
      await setMixer(
        clickVol: _clickVol.round(),
        trackVol: _trackVol.round(),
        splitPanFoh: _splitPan,
      );
    } catch (_) {}
  }

  Future<void> _broadcast() async {
    try {
      await broadcastState(activeSongTitle: _song.title);
    } catch (_) {}
  }

  // Follower: mirror host state changes into the local UI.
  Future<void> _pollRemote() async {
    if (_pollInFlight) return;
    _pollInFlight = true;
    try {
      final s = await getSyncStatus();
      if (!mounted) return;
      final follower = s.mode == 'client' && s.connected;
      if (follower != _isFollower) {
        setState(() => _isFollower = follower);
      }
      if (follower) {
        final changed = s.bpm != _bpm ||
            s.numerator != _numerator ||
            s.denominator != _denominator ||
            s.isPlaying != _isPlaying;
        if (changed) {
          setState(() {
            _bpm = s.bpm;
            _numerator = s.numerator;
            _denominator = s.denominator;
            _isPlaying = s.isPlaying;
            if (!s.isPlaying) {
              _currentBeat = 0;
              _beatFlash = 0.0;
            }
          });
        }
      }
    } catch (_) {
    } finally {
      _pollInFlight = false;
    }
  }

  Future<void> _toggleTransport() async {
    if (_busy || _isFollower) return;
    setState(() => _busy = true);
    try {
      if (_isPlaying) {
        await stopTransport();
        await WakelockPlus.disable();
        if (mounted) {
          setState(() {
            _isPlaying = false;
            _currentBeat = 0;
            _beatFlash = 0.0;
          });
        }
      } else {
        await startTransport();
        await WakelockPlus.enable();
        _lastBeatTick = getBeatTickCounter();
        if (mounted) {
          setState(() {
            _isPlaying = true;
            _currentBeat = 0;
            _beatFlash = 0.0;
            _beatFlashElapsedMs = 0.0;
          });
        }
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Audio error: $e'),
            backgroundColor: AppColors.warning,
          ),
        );
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _changeBpm(int next) async {
    if (_isFollower) return;
    final clamped = next.clamp(30, 300);
    if (clamped == _bpm) return;
    setState(() => _bpm = clamped);
    try {
      await setBpm(bpm: clamped);
    } catch (_) {}
    await _broadcast();
  }

  Future<void> _tapTempo() async {
    if (_isFollower) return;
    final now = DateTime.now().millisecondsSinceEpoch;
    if (_tapTimestampsMs.isNotEmpty && now - _tapTimestampsMs.last > 2000) {
      _tapTimestampsMs.clear();
    }
    _tapTimestampsMs.add(now);
    if (_tapTimestampsMs.length > 8) _tapTimestampsMs.removeAt(0);
    if (_tapTimestampsMs.length < 2) return;
    var total = 0;
    for (var i = 1; i < _tapTimestampsMs.length; i++) {
      total += _tapTimestampsMs[i] - _tapTimestampsMs[i - 1];
    }
    final avgMs = total / (_tapTimestampsMs.length - 1);
    if (avgMs <= 0) return;
    await _changeBpm((60000.0 / avgMs).round());
  }

  Future<void> _selectSong(int delta) async {
    if (_isFollower) return;
    final songs = _songs;
    final nextIndex = (_songIndex + delta) % songs.length;
    final next = songs[nextIndex];
    setState(() {
      _songIndex = nextIndex;
      _bpm = next.bpm;
      _numerator = next.numerator;
      _denominator = next.denominator;
      _currentBeat = 0;
    });
    try {
      await setBpm(bpm: next.bpm);
      await setTimeSignature(
        numerator: next.numerator,
        denominator: next.denominator,
      );
    } catch (_) {}
    await _broadcast();
  }

  Future<void> _updateMixer() async {
    try {
      await setMixer(
        clickVol: _clickVol.round(),
        trackVol: _trackVol.round(),
        splitPanFoh: _splitPan,
      );
    } catch (_) {}
  }
}
