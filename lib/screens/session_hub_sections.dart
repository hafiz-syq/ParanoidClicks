part of 'session_hub_screen.dart';

mixin _SessionHubSections on _SessionHubBase, _SessionHubActions {
  List<Widget> _buildHostSection() {
    return [
      SessionSectionTitle('CONNECTED MEMBERS (${_peers.length})'),
      if (_peers.isEmpty)
        const Text(
          'Waiting for followers on port 45455...',
          style: TextStyle(color: AppColors.dim, fontSize: 13),
        )
      else
        for (final p in _peers) PeerTile(peer: p),
    ];
  }

  List<Widget> _buildJoinSection(SyncStatus? s) {
    return [
      const SessionSectionTitle('HOSTS ON LAN'),
      if (_hosts.isEmpty)
        const Text(
          'No host beacon detected yet.',
          style: TextStyle(color: AppColors.dim, fontSize: 13),
        )
      else
        for (final h in _hosts) HostTile(host: h),
      const SessionSectionTitle('CONNECTED'),
      if (_peers.isEmpty)
        const Text(
          'Not connected to a host.',
          style: TextStyle(color: AppColors.dim, fontSize: 13),
        )
      else
        for (final p in _peers) PeerTile(peer: p),
      const SessionSectionTitle('MANUAL IP / REMOTE URL'),
      Row(
        children: [
          Expanded(
            child: TextField(
              controller: _urlController,
              style: const TextStyle(color: AppColors.secondary),
              keyboardType: TextInputType.url,
              decoration: InputDecoration(
                hintText: '192.168.1.10  or  ws://host:45455',
                hintStyle: const TextStyle(color: AppColors.dim, fontSize: 12),
                filled: true,
                fillColor: AppColors.surface,
                contentPadding:
                    const EdgeInsets.symmetric(horizontal: 12, vertical: 12),
                enabledBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(8),
                  borderSide: const BorderSide(color: AppColors.border),
                ),
                focusedBorder: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(8),
                  borderSide: const BorderSide(color: AppColors.primary),
                ),
              ),
            ),
          ),
          const SizedBox(width: 8),
          SizedBox(
            height: 52,
            child: ElevatedButton(
              onPressed: _busy ? null : _joinManual,
              style: ElevatedButton.styleFrom(
                backgroundColor: AppColors.primary,
                foregroundColor: AppColors.background,
                elevation: 0,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(8),
                ),
              ),
              child: const Text(
                'CONNECT',
                style: TextStyle(
                  fontSize: 13,
                  fontWeight: FontWeight.w800,
                  letterSpacing: 1.0,
                ),
              ),
            ),
          ),
        ],
      ),
      if (s != null && s.activeSongTitle.isNotEmpty) ...[
        const SessionSectionTitle('ACTIVE SONG'),
        Text(
          s.activeSongTitle,
          style: const TextStyle(
            color: AppColors.secondary,
            fontSize: 14,
            fontWeight: FontWeight.w800,
          ),
        ),
      ],
    ];
  }
}
