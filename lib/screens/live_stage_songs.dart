part of 'live_stage_screen.dart';

mixin _LiveStageSongs on _LiveStageBase {
  Future<void> _broadcast() async {
    try {
      await broadcastState(activeSongTitle: _songTitle);
    } catch (_) {}
  }

  Future<void> _initStage() async {
    final store = StorageService.instance;
    await store.init();
    store.revision.addListener(_onStoreChanged);
    if (!mounted) return;
    await _reloadFromStorage(applySong: true);
  }

  void _onStoreChanged() {
    if (!mounted || _isFollower) return;
    _reloadFromStorage();
  }

  Future<void> _reloadFromStorage({bool applySong = false}) async {
    final store = StorageService.instance;
    final songs = store.activeSetlist.songIds
        .map(store.songById)
        .whereType<SongModel>()
        .toList();
    if (!mounted) return;
    var index = songs.indexWhere((s) => s.id == _song?.id);
    if (index < 0 && songs.isNotEmpty) index = 0;
    final currentId = _song?.id;
    final nextId = index >= 0 ? songs[index].id : null;
    setState(() {
      _songs = songs;
      if (songs.isNotEmpty) _songIndex = index;
    });
    if (index >= 0 && (applySong || currentId != nextId)) {
      await _applySong(index);
    } else if (songs.isEmpty && !_isFollower) {
      try {
        await unloadBackingTrack();
      } catch (_) {}
    }
  }

  Future<void> _applySong(int index) async {
    if (_isFollower) return;
    if (index < 0 || index >= _songs.length) return;
    final song = _songs[index];
    setState(() {
      _songIndex = index;
      _bpm = song.bpm;
      _numerator = song.numerator;
      _denominator = song.denominator;
      _subdivision = song.subdivision;
      _splitPan = song.splitPanFoh;
      _currentBeat = 0;
    });
    try {
      await setBpm(bpm: song.bpm);
      await setTimeSignature(
        numerator: song.numerator,
        denominator: song.denominator,
      );
      await setSubdivision(subdivision: song.subdivision);
      await setMixer(
        clickVol: _clickVol.round(),
        trackVol: _trackVol.round(),
        splitPanFoh: song.splitPanFoh,
      );
      await _loadTrack(song);
    } catch (_) {}
    MidiService.instance.sendProgramChange(song.midiProgramChange);
    await _broadcast();
  }

  Future<void> _loadTrack(SongModel song) async {
    final path = song.audioPath;
    if (path == null || path.isEmpty) {
      await unloadBackingTrack();
    } else {
      await loadBackingTrack(filePath: path);
    }
  }

  Future<void> _selectSong(int delta) async {
    if (_isFollower || _songs.isEmpty) return;
    final next = (_songIndex + delta) % _songs.length;
    await _applySong(next < 0 ? next + _songs.length : next);
  }

  Future<void> _changeTimeSignature(int n, int d) async {
    if (_isFollower) return;
    if (n == _numerator && d == _denominator) return;
    setState(() {
      _numerator = n;
      _denominator = d;
      _currentBeat = 0;
    });
    try {
      await setTimeSignature(numerator: n, denominator: d);
    } catch (_) {}
    await _broadcast();
  }

  Future<void> _changeSubdivision(int s) async {
    if (_isFollower) return;
    if (s == _subdivision) return;
    setState(() => _subdivision = s);
    try {
      await setSubdivision(subdivision: s);
    } catch (_) {}
    await _broadcast();
  }

  /// Follower: host changed the active song -> load local audio and layout.
  Future<void> _applyRemoteSong(String title) async {
    final idx = _songs.indexWhere((s) => s.title == title);
    if (idx < 0) return;
    final song = _songs[idx];
    setState(() {
      _songIndex = idx;
      _splitPan = song.splitPanFoh;
    });
    try {
      await _loadTrack(song);
      await setMixer(
        clickVol: _clickVol.round(),
        trackVol: _trackVol.round(),
        splitPanFoh: song.splitPanFoh,
      );
    } catch (_) {}
    MidiService.instance.sendProgramChange(song.midiProgramChange);
  }
}
