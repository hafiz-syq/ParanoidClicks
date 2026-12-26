part of 'live_stage_screen.dart';

mixin _LiveStageWidgets on _LiveStageBase, _LiveStageActions {
  Widget _buildTopBar() {
    return Container(
      padding: const EdgeInsets.fromLTRB(16, 10, 16, 10),
      decoration: const BoxDecoration(
        color: AppColors.surface,
        border: Border(bottom: BorderSide(color: AppColors.border, width: 1)),
      ),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'NOW PLAYING',
                  style: TextStyle(
                    color: AppColors.dim,
                    fontSize: 11,
                    letterSpacing: 1.5,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  _song.title,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    color: AppColors.secondary,
                    fontSize: 20,
                    fontWeight: FontWeight.w800,
                    letterSpacing: 0.5,
                    fontFeatures: [FontFeature.tabularFigures()],
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: 12),
          StageNavButton(
            label: 'PREV',
            icon: Icons.skip_previous,
            onTap: () => _selectSong(-1),
          ),
          const SizedBox(width: 8),
          StageNavButton(
            label: 'NEXT',
            icon: Icons.skip_next,
            onTap: () => _selectSong(1),
          ),
        ],
      ),
    );
  }

  Widget _buildTransport() {
    final playing = _isPlaying;
    return Container(
      padding: const EdgeInsets.fromLTRB(16, 10, 16, 14),
      decoration: const BoxDecoration(
        color: AppColors.surface,
        border: Border(top: BorderSide(color: AppColors.border, width: 1)),
      ),
      child: SizedBox(
        width: double.infinity,
        height: 80,
        child: ElevatedButton(
          onPressed: _busy ? null : _toggleTransport,
          style: ElevatedButton.styleFrom(
            backgroundColor: playing ? AppColors.warning : AppColors.primary,
            foregroundColor: AppColors.secondary,
            disabledBackgroundColor: AppColors.elevated,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(10),
            ),
            elevation: 0,
          ),
          child: Text(
            playing ? 'STOP' : 'START',
            style: const TextStyle(
              fontSize: 28,
              fontWeight: FontWeight.w900,
              letterSpacing: 4.0,
            ),
          ),
        ),
      ),
    );
  }
}
