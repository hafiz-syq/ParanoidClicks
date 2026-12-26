part of 'session_hub_screen.dart';

mixin _SessionHubWidgets on _SessionHubBase, _SessionHubActions {
  Widget _buildHeader(SyncStatus? s) {
    final connected = s?.connected ?? false;
    final running = (s?.running ?? false) && _mode != 0;
    final ok = _mode == 1 ? running : connected;
    return Container(
      padding: const EdgeInsets.fromLTRB(16, 10, 16, 10),
      decoration: const BoxDecoration(
        color: AppColors.surface,
        border: Border(bottom: BorderSide(color: AppColors.border, width: 1)),
      ),
      child: Row(
        children: [
          const Expanded(
            child: Text(
              'SESSION HUB',
              style: TextStyle(
                color: AppColors.secondary,
                fontSize: 20,
                fontWeight: FontWeight.w800,
                letterSpacing: 0.5,
              ),
            ),
          ),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
            decoration: BoxDecoration(
              color: AppColors.elevated,
              borderRadius: BorderRadius.circular(6),
              border: Border.all(
                color: ok ? AppColors.ok : AppColors.border,
                width: 1,
              ),
            ),
            child: Text(
              ok ? 'SYNC ONLINE' : 'OFFLINE',
              style: TextStyle(
                color: ok ? AppColors.ok : AppColors.dim,
                fontSize: 11,
                fontWeight: FontWeight.w800,
                letterSpacing: 1.0,
              ),
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildModeSelector() {
    return Row(
      children: [
        SessionModeButton(
          label: 'STANDALONE',
          selected: _mode == 0,
          onTap: () => _selectMode(0),
        ),
        const SizedBox(width: 6),
        SessionModeButton(
          label: 'HOST SESSION',
          selected: _mode == 1,
          onTap: () => _selectMode(1),
        ),
        const SizedBox(width: 6),
        SessionModeButton(
          label: 'JOIN SESSION',
          selected: _mode == 2,
          onTap: () => _selectMode(2),
        ),
      ],
    );
  }

  Widget _buildStatusCard(SyncStatus? s) {
    final mode = _mode == 1
        ? 'HOST'
        : _mode == 2
            ? 'FOLLOWER'
            : 'STANDALONE';
    final ip = s?.localIp ?? '--';
    final rtt = s?.rttMs ?? 0.0;
    final offset = s?.clockOffsetMs ?? 0.0;
    final detail = _mode == 1
        ? 'UDP $ip:45454  |  WS :45455'
        : _mode == 2
            ? ((s?.connected ?? false)
                ? 'CONNECTED  ${s?.hostUrl ?? ''}'
                : 'SEARCHING FOR HOST...')
            : 'LOCAL PLAYBACK ONLY';
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: AppColors.border, width: 1),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Text(
                'MODE: $mode',
                style: const TextStyle(
                  color: AppColors.secondary,
                  fontSize: 13,
                  fontWeight: FontWeight.w800,
                  letterSpacing: 1.0,
                ),
              ),
              const Spacer(),
              Text(
                'IP $ip',
                style: const TextStyle(
                  color: AppColors.dim,
                  fontSize: 12,
                  fontWeight: FontWeight.w700,
                  fontFeatures: [FontFeature.tabularFigures()],
                ),
              ),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            detail,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(
              color: AppColors.dim,
              fontSize: 12,
              fontWeight: FontWeight.w600,
              fontFeatures: [FontFeature.tabularFigures()],
            ),
          ),
          const SizedBox(height: 8),
          Row(
            children: [
              Text(
                'RTT ${rtt.toStringAsFixed(1)} ms',
                style: TextStyle(
                  color:
                      rtt > 0 && rtt < 15.0 ? AppColors.ok : AppColors.secondary,
                  fontSize: 12,
                  fontWeight: FontWeight.w800,
                  fontFeatures: const [FontFeature.tabularFigures()],
                ),
              ),
              const SizedBox(width: 16),
              Text(
                'OFFSET ${offset.toStringAsFixed(1)} ms',
                style: const TextStyle(
                  color: AppColors.secondary,
                  fontSize: 12,
                  fontWeight: FontWeight.w800,
                  fontFeatures: [FontFeature.tabularFigures()],
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
