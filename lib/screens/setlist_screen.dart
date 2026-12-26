import 'dart:async';

// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:file_picker/file_picker.dart';
import 'package:uuid/uuid.dart';

import '../models/setlist_model.dart';
import '../models/song_model.dart';
import '../services/storage_service.dart';
import '../src/rust/api.dart';
import '../theme/app_colors.dart';
import '../widgets/pattern_panel.dart';

part 'setlist_actions.dart';
part 'setlist_dialogs.dart';
part 'setlist_dialogs_editor.dart';
part 'setlist_widgets.dart';
part 'setlist_song_card.dart';
part 'setlist_setlist_view.dart';

mixin _SetlistBase on State<SetlistScreen> {
  final StorageService _store = StorageService.instance;
  bool _locked = false;
  int _view = 0; // 0 LIBRARY, 1 SETLIST
  String? _listId;
  Timer? _lockTimer;

  Future<void> _init() async {
    await _store.init();
    _store.revision.addListener(_onStoreChanged);
    if (!mounted) return;
    setState(() {
      _listId = _store.activeSetlistId ?? _store.activeSetlist.id;
      _locked = isFollowerMode();
    });
  }

  void _onStoreChanged() {
    if (!mounted) return;
    setState(() {
      final exists = _store.setlists.any((l) => l.id == _listId);
      if (!exists) _listId = _store.activeSetlist.id;
    });
  }

  SetlistModel get _list => _store.setlists.firstWhere(
        (l) => l.id == _listId,
        orElse: () => _store.activeSetlist,
      );

  List<SongModel> get _listSongs => _list.songIds
      .map(_store.songById)
      .whereType<SongModel>()
      .toList();

  void _pollLock() {
    final locked = isFollowerMode();
    if (locked != _locked && mounted) setState(() => _locked = locked);
  }
}

class SetlistScreen extends StatefulWidget {
  const SetlistScreen({super.key});

  @override
  State<SetlistScreen> createState() => _SetlistScreenState();
}

class _SetlistScreenState extends State<SetlistScreen>
    with
        _SetlistBase,
        _SetlistActions,
        _SetlistWidgets,
        _SetlistSetlistView {
  @override
  void initState() {
    super.initState();
    _init();
    _lockTimer = Timer.periodic(
      const Duration(milliseconds: 600),
      (_) => _pollLock(),
    );
  }

  @override
  void dispose() {
    _lockTimer?.cancel();
    StorageService.instance.revision.removeListener(_onStoreChanged);
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      body: SafeArea(
        child: Column(
          children: [
            _buildHeader(),
            Expanded(
              child: _view == 0 ? _buildLibrary() : _buildSetlist(),
            ),
          ],
        ),
      ),
    );
  }
}
