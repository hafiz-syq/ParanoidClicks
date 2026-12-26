// ignore: deprecated_member_use
import 'package:flutter/material.dart';

import '../src/rust/sync.dart';
import '../theme/app_colors.dart';

/// Band member row with ping indicator (green < 15 ms, white < 50 ms, red).
class PeerTile extends StatelessWidget {
  const PeerTile({super.key, required this.peer});

  final ConnectedPeer peer;

  @override
  Widget build(BuildContext context) {
    final ping = peer.pingMs;
    final color = ping <= 0
        ? AppColors.dim
        : ping < 15.0
            ? AppColors.ok
            : ping >= 50.0
                ? AppColors.warning
                : AppColors.secondary;
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(8),
        border: Border.all(color: AppColors.border, width: 1),
      ),
      child: Row(
        children: [
          Icon(
            peer.isHost ? Icons.wifi_tethering : Icons.smartphone,
            color: peer.isHost ? AppColors.primary : AppColors.secondary,
            size: 20,
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  peer.isHost ? '${peer.name} (HOST)' : peer.name,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    color: AppColors.secondary,
                    fontSize: 14,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  peer.address,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    color: AppColors.dim,
                    fontSize: 11,
                    fontWeight: FontWeight.w600,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: 8),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
            decoration: BoxDecoration(
              color: AppColors.elevated,
              borderRadius: BorderRadius.circular(6),
              border: Border.all(color: color, width: 1),
            ),
            child: Text(
              ping <= 0 ? '-- ms' : '${ping.toStringAsFixed(1)} ms',
              style: TextStyle(
                color: color,
                fontSize: 12,
                fontWeight: FontWeight.w800,
                fontFeatures: const [FontFeature.tabularFigures()],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

/// Discovered LAN host row (UDP beacon).
class HostTile extends StatelessWidget {
  const HostTile({super.key, required this.host});

  final DiscoveredHost host;

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 10),
      decoration: BoxDecoration(
        color: AppColors.elevated,
        borderRadius: BorderRadius.circular(8),
        border: Border.all(color: AppColors.border, width: 1),
      ),
      child: Row(
        children: [
          const Icon(Icons.router, color: AppColors.primary, size: 20),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  host.deviceName,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    color: AppColors.secondary,
                    fontSize: 14,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  '${host.ip}:${host.wsPort}',
                  style: const TextStyle(
                    color: AppColors.dim,
                    fontSize: 11,
                    fontWeight: FontWeight.w600,
                    fontFeatures: [FontFeature.tabularFigures()],
                  ),
                ),
              ],
            ),
          ),
          const Text(
            'AUTO-JOIN',
            style: TextStyle(
              color: AppColors.ok,
              fontSize: 10,
              fontWeight: FontWeight.w800,
              letterSpacing: 1.0,
            ),
          ),
        ],
      ),
    );
  }
}
