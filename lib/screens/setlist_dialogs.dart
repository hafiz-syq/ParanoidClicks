part of 'setlist_screen.dart';

class SongDraft {
  const SongDraft({
    required this.title,
    required this.bpm,
    required this.numerator,
    required this.denominator,
    required this.subdivision,
    required this.audioPath,
    required this.splitPanFoh,
    required this.notes,
    this.midiProgramChange,
  });

  final String title;
  final int bpm;
  final int numerator;
  final int denominator;
  final int subdivision;
  final String? audioPath;
  final bool splitPanFoh;
  final String notes;
  final int? midiProgramChange;

  SongModel toSong(String id) => SongModel(
        id: id,
        title: title,
        bpm: bpm,
        numerator: numerator,
        denominator: denominator,
        subdivision: subdivision,
        audioPath: audioPath,
        splitPanFoh: splitPanFoh,
        notes: notes,
        midiProgramChange: midiProgramChange,
      );
}

Future<bool?> showConfirm(BuildContext context, String question) {
  return showDialog<bool>(
    context: context,
    builder: (ctx) => AlertDialog(
      backgroundColor: AppColors.surface,
      title: Text(question, style: const TextStyle(color: AppColors.secondary)),
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(ctx, false),
          child: const Text('CANCEL'),
        ),
        TextButton(
          onPressed: () => Navigator.pop(ctx, true),
          child: const Text('DELETE', style: TextStyle(color: AppColors.warning)),
        ),
      ],
    ),
  );
}

Future<String?> showSetlistNameDialog(BuildContext context, String initial) {
  final controller = TextEditingController(text: initial);
  return showDialog<String>(
    context: context,
    builder: (ctx) => AlertDialog(
      backgroundColor: AppColors.surface,
      title: Text(
        initial.isEmpty ? 'NEW SETLIST' : 'RENAME SETLIST',
        style: const TextStyle(color: AppColors.secondary),
      ),
      content: TextField(
        controller: controller,
        autofocus: true,
        style: const TextStyle(color: AppColors.secondary),
        decoration: const InputDecoration(
          labelText: 'Setlist name',
          labelStyle: TextStyle(color: AppColors.dim),
        ),
      ),
      actions: [
        TextButton(
          onPressed: () => Navigator.pop(ctx),
          child: const Text('CANCEL'),
        ),
        TextButton(
          onPressed: () => Navigator.pop(ctx, controller.text),
          child: const Text('SAVE'),
        ),
      ],
    ),
  );
}

Future<SongModel?> showSongPicker(BuildContext context, List<SongModel> songs) {
  return showDialog<SongModel>(
    context: context,
    builder: (ctx) => SimpleDialog(
      backgroundColor: AppColors.surface,
      title: const Text('ADD SONG', style: TextStyle(color: AppColors.secondary)),
      children: [
        for (final s in songs)
          SimpleDialogOption(
            onPressed: () => Navigator.pop(ctx, s),
            child: Text(
              '${s.title}  ${s.bpm} BPM  ${s.timeSignatureLabel}',
              style: const TextStyle(color: AppColors.secondary),
            ),
          ),
      ],
    ),
  );
}
