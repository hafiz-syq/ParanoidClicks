// ignore: deprecated_member_use
import 'package:flutter/material.dart';

import '../theme/app_colors.dart';

/// Horizontal beat indicator. Flash is driven by the parent ticker:
/// 1.0 = instant peak (0 ms attack), exponential fade-out to 0 in ~90 ms.
class BeatBar extends StatelessWidget {
  const BeatBar({
    super.key,
    required this.numerator,
    required this.denominator,
    required this.currentBeat,
    required this.isPlaying,
    required this.flash,
  });

  final int numerator;
  final int denominator;
  final int currentBeat;
  final bool isPlaying;
  final double flash;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            const Text(
              'BEAT',
              style: TextStyle(
                color: AppColors.dim,
                fontSize: 11,
                letterSpacing: 1.5,
                fontWeight: FontWeight.w700,
              ),
            ),
            Text(
              '$numerator/$denominator',
              style: const TextStyle(
                color: AppColors.secondary,
                fontSize: 14,
                fontWeight: FontWeight.w700,
                fontFeatures: [FontFeature.tabularFigures()],
              ),
            ),
          ],
        ),
        const SizedBox(height: 8),
        Row(
          children: List.generate(numerator, (i) {
            final isActive = isPlaying && i == currentBeat;
            final isDownbeat = i == 0;
            final peak = isDownbeat ? AppColors.secondary : AppColors.primary;
            Color color;
            if (isActive) {
              final base = isDownbeat ? AppColors.primary : AppColors.secondary;
              color = Color.lerp(base, peak, flash * 0.85)!
                  .withValues(alpha: 0.35 + 0.65 * flash);
            } else {
              color = AppColors.dim;
            }
            return Expanded(
              child: Padding(
                padding: EdgeInsets.only(right: i == numerator - 1 ? 0 : 6),
                child: Container(
                  height: 72,
                  decoration: BoxDecoration(
                    color: color,
                    borderRadius: BorderRadius.circular(6),
                    border: Border.all(
                      color: isActive ? color : AppColors.border,
                      width: 1,
                    ),
                    boxShadow: isActive && flash > 0
                        ? [
                            BoxShadow(
                              color: peak.withValues(alpha: 0.55 * flash),
                              blurRadius: 18 * flash,
                              spreadRadius: 1,
                            ),
                          ]
                        : null,
                  ),
                  alignment: Alignment.center,
                  child: Text(
                    '${i + 1}',
                    style: TextStyle(
                      color: isActive
                          ? AppColors.background
                          : AppColors.background.withValues(alpha: 0.6),
                      fontSize: 20,
                      fontWeight: FontWeight.w800,
                      fontFeatures: const [FontFeature.tabularFigures()],
                    ),
                  ),
                ),
              ),
            );
          }),
        ),
      ],
    );
  }
}
