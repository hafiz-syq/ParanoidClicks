// ignore: deprecated_member_use
import 'package:flutter/material.dart';

import '../theme/app_colors.dart';
import 'stage_buttons.dart';

/// Large integer BPM display with -/+ and wide TAP button.
class BpmPanel extends StatelessWidget {
  const BpmPanel({
    super.key,
    required this.bpm,
    required this.onDecrease,
    required this.onIncrease,
    required this.onTap,
    this.enabled = true,
  });

  final int bpm;
  final VoidCallback onDecrease;
  final VoidCallback onIncrease;
  final VoidCallback onTap;
  final bool enabled;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: AppColors.border, width: 1),
      ),
      child: Column(
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.center,
            children: [
              StageRoundButton(
                label: '\u2212',
                semanticLabel: 'Decrease BPM',
                onTap: onDecrease,
                enabled: enabled,
              ),
              Expanded(
                child: Column(
                  children: [
                    Text(
                      '$bpm',
                      style: const TextStyle(
                        color: AppColors.secondary,
                        fontSize: 56,
                        height: 1.0,
                        fontWeight: FontWeight.w800,
                        fontFeatures: [FontFeature.tabularFigures()],
                      ),
                    ),
                    const SizedBox(height: 4),
                    const Text(
                      'BPM',
                      style: TextStyle(
                        color: AppColors.primary,
                        fontSize: 13,
                        letterSpacing: 2.0,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                  ],
                ),
              ),
              StageRoundButton(
                label: '+',
                semanticLabel: 'Increase BPM',
                onTap: onIncrease,
                enabled: enabled,
              ),
            ],
          ),
          const SizedBox(height: 16),
          SizedBox(
            width: double.infinity,
            height: 56,
            child: ElevatedButton(
              onPressed: enabled ? onTap : null,
              style: ElevatedButton.styleFrom(
                backgroundColor: AppColors.elevated,
                foregroundColor: AppColors.secondary,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(8),
                  side: const BorderSide(color: AppColors.border, width: 1),
                ),
                elevation: 0,
              ),
              child: const Text(
                'TAP',
                style: TextStyle(
                  fontSize: 20,
                  fontWeight: FontWeight.w800,
                  letterSpacing: 3.0,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
