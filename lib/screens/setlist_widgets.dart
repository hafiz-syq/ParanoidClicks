part of 'setlist_screen.dart';

mixin _SetlistWidgets on _SetlistBase, _SetlistActions {
  Widget _buildHeader() {
    return Container(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
      decoration: const BoxDecoration(
        color: AppColors.surface,
        border: Border(bottom: BorderSide(color: AppColors.border, width: 1)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            children: [
              const Expanded(
                child: Text(
                  'SETLISTS',
                  style: TextStyle(
                    color: AppColors.secondary,
                    fontSize: 20,
                    fontWeight: FontWeight.w800,
                    letterSpacing: 1.5,
                  ),
                ),
              ),
              if (_locked) _lockBadge(),
            ],
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              _modeButton('LIBRARY', 0),
              const SizedBox(width: 8),
              _modeButton('SETLIST', 1),
            ],
          ),
        ],
      ),
    );
  }

  Widget _lockBadge() {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration: BoxDecoration(
        color: AppColors.warning.withValues(alpha: 0.18),
        borderRadius: BorderRadius.circular(6),
        border: Border.all(color: AppColors.warning, width: 1),
      ),
      child: const Text(
        'LOCKED TO HOST',
        style: TextStyle(
          color: AppColors.warning,
          fontSize: 11,
          fontWeight: FontWeight.w800,
        ),
      ),
    );
  }

  Widget _modeButton(String label, int view) {
    final selected = _view == view;
    return Expanded(
      child: SizedBox(
        height: 46,
        child: ElevatedButton(
          onPressed: () => setState(() => _view = view),
          style: ElevatedButton.styleFrom(
            backgroundColor: selected ? AppColors.primary : AppColors.elevated,
            foregroundColor:
                selected ? AppColors.background : AppColors.secondary,
            elevation: 0,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(8),
              side: const BorderSide(color: AppColors.border, width: 1),
            ),
          ),
          child: Text(
            label,
            style: const TextStyle(
              fontSize: 13,
              fontWeight: FontWeight.w800,
              letterSpacing: 1.0,
            ),
          ),
        ),
      ),
    );
  }

  Widget _buildLibrary() {
    final songs = _store.songs;
    return Column(
      children: [
        Expanded(
          child: songs.isEmpty
              ? const Center(
                  child: Text(
                    'NO SONGS YET',
                    style: TextStyle(color: AppColors.dim),
                  ),
                )
              : ListView.separated(
                  padding: const EdgeInsets.all(16),
                  itemCount: songs.length,
                  separatorBuilder: (_, __) => const SizedBox(height: 10),
                  itemBuilder: (_, i) => SongCard(
                    song: songs[i],
                    trailing: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        IconButton(
                          icon: const Icon(Icons.edit, size: 20),
                          color: AppColors.secondary,
                          onPressed: () => _editSong(songs[i]),
                        ),
                        IconButton(
                          icon: const Icon(Icons.delete_outline, size: 20),
                          color: AppColors.warning,
                          onPressed: () => _deleteSong(songs[i]),
                        ),
                      ],
                    ),
                  ),
                ),
        ),
        _bigButton(
          label: 'ADD SONG',
          icon: Icons.add,
          onTap: () => _editSong(),
        ),
      ],
    );
  }

  Widget _bigButton({
    required String label,
    required IconData icon,
    VoidCallback? onTap,
  }) {
    return Container(
      padding: const EdgeInsets.fromLTRB(16, 4, 16, 14),
      child: SizedBox(
        width: double.infinity,
        height: 64,
        child: ElevatedButton.icon(
          onPressed: onTap,
          icon: Icon(icon, size: 20),
          label: Text(
            label,
            style: const TextStyle(
              fontSize: 18,
              fontWeight: FontWeight.w900,
              letterSpacing: 2.0,
            ),
          ),
          style: ElevatedButton.styleFrom(
            backgroundColor: AppColors.primary,
            foregroundColor: AppColors.background,
            disabledBackgroundColor: AppColors.elevated,
            disabledForegroundColor: AppColors.dim,
            elevation: 0,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(10),
            ),
          ),
        ),
      ),
    );
  }
}

