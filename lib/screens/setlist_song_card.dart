part of 'setlist_screen.dart';

/// Library/setlist song row with BPM, time signature, and subdivision badges.
class SongCard extends StatelessWidget {
  const SongCard({super.key, required this.song, required this.trailing});

  final SongModel song;
  final Widget trailing;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.fromLTRB(14, 10, 6, 10),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: AppColors.border, width: 1),
      ),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  song.title,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    color: AppColors.secondary,
                    fontSize: 16,
                    fontWeight: FontWeight.w800,
                    letterSpacing: 0.5,
                  ),
                ),
                const SizedBox(height: 6),
                Wrap(
                  spacing: 6,
                  runSpacing: 4,
                  children: [
                    _badge('${song.bpm} BPM', AppColors.primary),
                    _badge(song.timeSignatureLabel, AppColors.elevated),
                    _badge(song.subdivisionLabel, AppColors.elevated),
                    if (song.audioPath != null) _badge('TRACK', AppColors.ok),
                  ],
                ),
                if (song.notes.isNotEmpty)
                  Padding(
                    padding: const EdgeInsets.only(top: 4),
                    child: Text(
                      song.notes,
                      overflow: TextOverflow.ellipsis,
                      style:
                          const TextStyle(color: AppColors.dim, fontSize: 11),
                    ),
                  ),
              ],
            ),
          ),
          trailing,
        ],
      ),
    );
  }

  Widget _badge(String text, Color color) {
    final isOrange = color == AppColors.primary;
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 6, vertical: 3),
      decoration: BoxDecoration(
        color: isOrange
            ? AppColors.primary.withValues(alpha: 0.18)
            : AppColors.elevated,
        borderRadius: BorderRadius.circular(5),
        border: Border.all(
          color: color == AppColors.ok ? color : AppColors.border,
        ),
      ),
      child: Text(
        text,
        style: TextStyle(
          color: isOrange ? AppColors.primary : AppColors.secondary,
          fontSize: 10,
          fontWeight: FontWeight.w800,
          letterSpacing: 0.6,
        ),
      ),
    );
  }
}
