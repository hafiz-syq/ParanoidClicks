// ignore: deprecated_member_use
import 'package:flutter/material.dart';

import '../theme/app_colors.dart';

/// Time signature + subdivision selector chips (locked when Follower).
class PatternPanel extends StatelessWidget {
  const PatternPanel({
    super.key,
    required this.numerator,
    required this.denominator,
    required this.subdivision,
    required this.enabled,
    required this.onTimeSignature,
    required this.onSubdivision,
  });

  final int numerator;
  final int denominator;
  final int subdivision;
  final bool enabled;
  final void Function(int numerator, int denominator) onTimeSignature;
  final ValueChanged<int> onSubdivision;

  static const List<(int, int)> signatures = [
    (4, 4),
    (3, 4),
    (2, 4),
    (6, 8),
    (5, 4),
    (7, 8),
    (9, 8),
    (11, 8),
  ];

  static const List<String> subdivisionLabels = [
    'Quarter',
    'Eighth',
    'Triplet',
    'Sixteenth',
    'Dotted 8th',
  ];

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 12),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: AppColors.border, width: 1),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const Text(
            'TIME SIGNATURE',
            style: TextStyle(
              color: AppColors.dim,
              fontSize: 11,
              letterSpacing: 1.5,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 8),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              for (final sig in signatures)
                _PatternChip(
                  label: '${sig.$1}/${sig.$2}',
                  selected: sig.$1 == numerator && sig.$2 == denominator,
                  enabled: enabled,
                  onTap: () => onTimeSignature(sig.$1, sig.$2),
                ),
            ],
          ),
          const SizedBox(height: 14),
          const Text(
            'SUBDIVISION',
            style: TextStyle(
              color: AppColors.dim,
              fontSize: 11,
              letterSpacing: 1.5,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 8),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              for (var i = 0; i < subdivisionLabels.length; i++)
                _PatternChip(
                  label: subdivisionLabels[i],
                  selected: i == subdivision,
                  enabled: enabled,
                  onTap: () => onSubdivision(i),
                ),
            ],
          ),
        ],
      ),
    );
  }
}

class _PatternChip extends StatelessWidget {
  const _PatternChip({
    required this.label,
    required this.selected,
    required this.enabled,
    required this.onTap,
  });

  final String label;
  final bool selected;
  final bool enabled;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final fg = selected ? AppColors.background : AppColors.secondary;
    return Opacity(
      opacity: enabled ? 1.0 : 0.4,
      child: Material(
        color: selected ? AppColors.primary : AppColors.elevated,
        borderRadius: BorderRadius.circular(8),
        child: InkWell(
          onTap: enabled ? onTap : null,
          borderRadius: BorderRadius.circular(8),
          child: Container(
            constraints: const BoxConstraints(minHeight: 44),
            padding: const EdgeInsets.symmetric(horizontal: 14),
            alignment: Alignment.center,
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(8),
              border: Border.all(color: AppColors.border, width: 1),
            ),
            child: Text(
              label,
              style: TextStyle(
                color: fg,
                fontSize: 13,
                fontWeight: FontWeight.w800,
                letterSpacing: 0.5,
              ),
            ),
          ),
        ),
      ),
    );
  }
}
