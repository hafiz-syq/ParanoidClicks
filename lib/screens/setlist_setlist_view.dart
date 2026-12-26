part of 'setlist_screen.dart';

mixin _SetlistSetlistView on _SetlistBase, _SetlistActions, _SetlistWidgets {
  Widget _buildSetlist() {
    final songs = _listSongs;
    final lists = _store.setlists;
    return Column(
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 4),
          child: Row(
            children: [
              Expanded(
                child: DropdownButtonFormField<String>(
                  key: ValueKey('list-${_list.id}'),
                  initialValue: _list.id,
                  dropdownColor: AppColors.elevated,
                  style: const TextStyle(color: AppColors.secondary),
                  decoration: const InputDecoration(
                    labelText: 'SETLIST',
                    labelStyle: TextStyle(color: AppColors.dim),
                  ),
                  items: [
                    for (final l in lists)
                      DropdownMenuItem(value: l.id, child: Text(l.name)),
                  ],
                  onChanged: (v) {
                    if (v != null) setState(() => _listId = v);
                  },
                ),
              ),
              const SizedBox(width: 8),
              IconButton(
                tooltip: 'New setlist',
                icon: const Icon(Icons.add, color: AppColors.secondary),
                onPressed: _newSetlist,
              ),
              IconButton(
                tooltip: 'Rename',
                icon: const Icon(
                  Icons.edit,
                  size: 20,
                  color: AppColors.secondary,
                ),
                onPressed: _renameSetlist,
              ),
              IconButton(
                tooltip: 'Delete',
                icon: const Icon(
                  Icons.delete_outline,
                  size: 20,
                  color: AppColors.warning,
                ),
                onPressed: _deleteSetlist,
              ),
            ],
          ),
        ),
        Expanded(
          child: songs.isEmpty
              ? const Center(
                  child: Text(
                    'SETLIST IS EMPTY',
                    style: TextStyle(color: AppColors.dim),
                  ),
                )
              : ReorderableListView.builder(
                  padding: const EdgeInsets.all(16),
                  itemCount: songs.length,
                  onReorderItem: _reorder,
                  itemBuilder: (_, i) {
                    final s = songs[i];
                    return Padding(
                      key: ValueKey('${_list.id}-${s.id}'),
                      padding: const EdgeInsets.only(bottom: 10),
                      child: SongCard(
                        song: s,
                        trailing: Row(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            IconButton(
                              icon: const Icon(Icons.close, size: 20),
                              color: AppColors.warning,
                              onPressed: () => _removeFromList(i),
                            ),
                            ReorderableDragStartListener(
                              index: i,
                              child: const Padding(
                                padding: EdgeInsets.all(8),
                                child: Icon(
                                  Icons.drag_handle,
                                  color: AppColors.dim,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    );
                  },
                ),
        ),
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 0, 16, 8),
          child: SizedBox(
            width: double.infinity,
            height: 52,
            child: OutlinedButton.icon(
              onPressed: _addSongToList,
              icon: const Icon(Icons.playlist_add, size: 18),
              label: const Text(
                'ADD SONG TO SETLIST',
                style: TextStyle(
                  fontWeight: FontWeight.w800,
                  letterSpacing: 1,
                ),
              ),
              style: OutlinedButton.styleFrom(
                foregroundColor: AppColors.secondary,
                backgroundColor: AppColors.elevated,
                side: const BorderSide(color: AppColors.border, width: 1),
              ),
            ),
          ),
        ),
        _bigButton(
          label: _locked ? 'CONTROLLED BY HOST' : 'LOAD TO STAGE',
          icon: _locked ? Icons.lock : Icons.upload,
          onTap: _locked ? null : _loadToStage,
        ),
      ],
    );
  }
}
