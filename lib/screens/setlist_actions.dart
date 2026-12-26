part of 'setlist_screen.dart';

mixin _SetlistActions on _SetlistBase {
  void _snack(String msg) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(msg), backgroundColor: AppColors.warning),
    );
  }

  Future<String?> _pickAudio() async {
    try {
      final files = await FilePicker.pickFiles(type: FileType.audio);
      if (files.isEmpty) return null;
      return files.first.path;
    } catch (e) {
      _snack('File picker error: $e');
      return null;
    }
  }

  Future<void> _editSong([SongModel? existing]) async {
    final draft = await showSongEditor(context, existing, _pickAudio);
    if (draft == null) return;
    final id = existing?.id ?? const Uuid().v4();
    await _store.upsertSong(draft.toSong(id));
  }

  Future<void> _deleteSong(SongModel song) async {
    final ok = await showConfirm(context, 'Delete "${song.title}"?');
    if (ok != true) return;
    await _store.deleteSong(song.id);
  }

  Future<void> _addSongToList() async {
    final candidates = _store.songs;
    if (candidates.isEmpty) {
      _snack('Add a song to the library first');
      return;
    }
    final picked = await showSongPicker(context, candidates);
    if (picked == null) return;
    final ids = [..._list.songIds, picked.id];
    await _store.upsertSetlist(_list.copyWith(songIds: ids));
  }

  Future<void> _removeFromList(int index) async {
    final ids = [..._list.songIds]..removeAt(index);
    await _store.upsertSetlist(_list.copyWith(songIds: ids));
  }

  Future<void> _reorder(int oldIndex, int newIndex) async {
    if (_locked) return;
    final ids = [..._list.songIds];
    final moved = ids.removeAt(oldIndex);
    ids.insert(newIndex, moved);
    await _store.upsertSetlist(_list.copyWith(songIds: ids));
  }

  Future<void> _newSetlist() async {
    final name = await showSetlistNameDialog(context, '');
    if (name == null || name.trim().isEmpty) return;
    final list = SetlistModel(
      id: const Uuid().v4(),
      name: name.trim().toUpperCase(),
      songIds: const [],
    );
    await _store.upsertSetlist(list);
    if (mounted) setState(() => _listId = list.id);
  }

  Future<void> _renameSetlist() async {
    final name = await showSetlistNameDialog(context, _list.name);
    if (name == null || name.trim().isEmpty) return;
    await _store.upsertSetlist(_list.copyWith(name: name.trim().toUpperCase()));
  }

  Future<void> _deleteSetlist() async {
    if (_store.setlists.length <= 1) {
      _snack('Keep at least one setlist');
      return;
    }
    final ok = await showConfirm(context, 'Delete "${_list.name}"?');
    if (ok != true) return;
    await _store.deleteSetlist(_list.id);
  }

  Future<void> _loadToStage() async {
    if (_locked) return;
    if (_listSongs.isEmpty) {
      _snack('Setlist is empty');
      return;
    }
    await _store.setActiveSetlist(_list.id);
    _snack('Loaded "${_list.name}" to stage');
  }
}
