import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../models/setlist_model.dart';
import '../models/song_model.dart';

/// Persistent song library + setlists backed by SharedPreferences (JSON).
class StorageService {
  StorageService._();

  static final StorageService instance = StorageService._();

  static const _songsKey = 'pc_songs_v1';
  static const _setlistsKey = 'pc_setlists_v1';
  static const _activeKey = 'pc_active_setlist_v1';

  /// Increments on every save so screens can refresh.
  final ValueNotifier<int> revision = ValueNotifier<int>(0);
  final List<SongModel> songs = [];
  final List<SetlistModel> setlists = [];
  String? activeSetlistId;
  Future<void>? _initializing;

  Future<void> init() => _initializing ??= _load();

  Future<void> _load() async {
    final prefs = await SharedPreferences.getInstance();
    final rawSongs = prefs.getString(_songsKey);
    final rawLists = prefs.getString(_setlistsKey);
    if (rawSongs != null) {
      songs.addAll(_decodeList(rawSongs, SongModel.fromJson));
    }
    if (rawLists != null) {
      setlists.addAll(_decodeList(rawLists, SetlistModel.fromJson));
    }
    activeSetlistId = prefs.getString(_activeKey);
    if (songs.isEmpty) _seed();
    if (setlists.isEmpty) {
      setlists.add(SetlistModel(
        id: 'default',
        name: 'DEFAULT SET',
        songIds: songs.map((s) => s.id).toList(),
      ));
    }
    final hasActive = setlists.any((s) => s.id == activeSetlistId);
    if (!hasActive) activeSetlistId = setlists.first.id;
    await _persist();
  }

  List<T> _decodeList<T>(String raw, T Function(Map<String, dynamic>) fn) {
    try {
      final data = jsonDecode(raw) as List<dynamic>;
      return data
          .map((e) => fn(Map<String, dynamic>.from(e as Map)))
          .toList();
    } catch (_) {
      return [];
    }
  }

  void _seed() {
    songs.addAll(const [
      SongModel(
        id: 'seed-warm-up',
        title: 'WARM UP',
        bpm: 120,
        numerator: 4,
        denominator: 4,
      ),
      SongModel(
        id: 'seed-night-drive',
        title: 'NIGHT DRIVE',
        bpm: 129,
        numerator: 4,
        denominator: 4,
        subdivision: 1,
      ),
      SongModel(
        id: 'seed-odd-meter',
        title: 'ODD METER',
        bpm: 140,
        numerator: 5,
        denominator: 4,
        subdivision: 2,
      ),
    ]);
  }

  SongModel? songById(String id) {
    for (final s in songs) {
      if (s.id == id) return s;
    }
    return null;
  }

  SetlistModel get activeSetlist => setlists.firstWhere(
        (s) => s.id == activeSetlistId,
        orElse: () => setlists.first,
      );

  List<SongModel> activeSongs() => activeSetlist.songIds
      .map(songById)
      .whereType<SongModel>()
      .toList();

  Future<void> upsertSong(SongModel song) async {
    final i = songs.indexWhere((s) => s.id == song.id);
    if (i >= 0) {
      songs[i] = song;
    } else {
      songs.add(song);
    }
    await _persist();
  }

  Future<void> deleteSong(String id) async {
    songs.removeWhere((s) => s.id == id);
    for (var i = 0; i < setlists.length; i++) {
      final l = setlists[i];
      setlists[i] = l.copyWith(
        songIds: l.songIds.where((x) => x != id).toList(),
      );
    }
    await _persist();
  }

  Future<void> upsertSetlist(SetlistModel list) async {
    final i = setlists.indexWhere((s) => s.id == list.id);
    if (i >= 0) {
      setlists[i] = list;
    } else {
      setlists.add(list);
    }
    await _persist();
  }

  Future<void> deleteSetlist(String id) async {
    if (setlists.length <= 1) return;
    setlists.removeWhere((s) => s.id == id);
    if (activeSetlistId == id) activeSetlistId = setlists.first.id;
    await _persist();
  }

  Future<void> setActiveSetlist(String id) async {
    activeSetlistId = id;
    await _persist();
  }

  Future<void> _persist() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setString(
      _songsKey,
      jsonEncode(songs.map((s) => s.toJson()).toList()),
    );
    await prefs.setString(
      _setlistsKey,
      jsonEncode(setlists.map((s) => s.toJson()).toList()),
    );
    await prefs.setString(_activeKey, activeSetlistId ?? '');
    revision.value++;
  }
}
