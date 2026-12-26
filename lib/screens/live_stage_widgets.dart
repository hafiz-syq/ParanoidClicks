part of 'live_stage_screen.dart';

mixin _LiveStageWidgets on _LiveStageBase, _LiveStageActions {
  Widget _buildFollowerBadge() {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
      color: AppColors.warning.withValues(alpha: 0.18),
      child: const Row(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          Icon(Icons.lock, size: 14, color: AppColors.warning),
          SizedBox(width: 6),
          Text(
            'FOLLOWER \u2022 LOCKED TO HOST',
            style: TextStyle(
              color: AppColors.warning,
              fontSize: 12,
              fontWeight: FontWeight.w800,
              letterSpacing: 1.2,
            ),
          ),
        ],
      ),
    );
  }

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
            enabled: !_isFollower,
            onTap: () => _selectSong(-1),
          ),
          const SizedBox(width: 8),
          StageNavButton(
            label: 'NEXT',
            icon: Icons.skip_next,
            enabled: !_isFollower,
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
          onPressed: (_busy || _isFollower) ? null : _toggleTransport,
          style: ElevatedButton.styleFrom(
            backgroundColor: playing ? AppColors.warning : AppColors.primary,
            foregroundColor: AppColors.secondary,
            disabledBackgroundColor: AppColors.elevated,
            disabledForegroundColor: AppColors.dim,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(10),
            ),
            elevation: 0,
          ),
          child: Text(
            _isFollower ? 'CONTROLLED BY HOST' : (playing ? 'STOP' : 'START'),
            style: TextStyle(
              fontSize: _isFollower ? 16 : 28,
              fontWeight: FontWeight.w900,
              letterSpacing: _isFollower ? 1.5 : 4.0,
            ),
          ),
        ),
      ),
    );
  }
}
