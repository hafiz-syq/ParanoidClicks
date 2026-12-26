// ignore: deprecated_member_use
import 'package:flutter/material.dart';

import '../theme/app_colors.dart';
import 'live_stage_screen.dart';
import 'session_hub_screen.dart';
import 'setlist_screen.dart';

/// Bottom tab shell. Uses IndexedStack so LiveStageScreen keeps its state.
class MainShell extends StatefulWidget {
  const MainShell({super.key});

  @override
  State<MainShell> createState() => _MainShellState();
}

class _MainShellState extends State<MainShell> {
  int _index = 0;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      body: IndexedStack(
        index: _index,
        children: const [
          LiveStageScreen(),
          SessionHubScreen(),
          SetlistScreen(),
        ],
      ),
      bottomNavigationBar: Container(
        decoration: const BoxDecoration(
          color: AppColors.surface,
          border: Border(top: BorderSide(color: AppColors.border, width: 1)),
        ),
        child: SafeArea(
          top: false,
          child: SizedBox(
            height: 62,
            child: Row(
              children: [
                _TabButton(
                  label: 'LIVE STAGE',
                  icon: Icons.graphic_eq,
                  selected: _index == 0,
                  onTap: () => setState(() => _index = 0),
                ),
                _TabButton(
                  label: 'SESSION HUB',
                  icon: Icons.hub,
                  selected: _index == 1,
                  onTap: () => setState(() => _index = 1),
                ),
                _TabButton(
                  label: 'SETLISTS',
                  icon: Icons.queue_music,
                  selected: _index == 2,
                  onTap: () => setState(() => _index = 2),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _TabButton extends StatelessWidget {
  const _TabButton({
    required this.label,
    required this.icon,
    required this.selected,
    required this.onTap,
  });

  final String label;
  final IconData icon;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final color = selected ? AppColors.primary : AppColors.dim;
    return Expanded(
      child: InkWell(
        onTap: onTap,
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(icon, color: color, size: 24),
            const SizedBox(height: 4),
            Text(
              label,
              style: TextStyle(
                color: selected ? AppColors.secondary : AppColors.dim,
                fontSize: 11,
                fontWeight: FontWeight.w800,
                letterSpacing: 1.0,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
