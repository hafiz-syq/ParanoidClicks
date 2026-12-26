part of 'setlist_screen.dart';

Future<SongDraft?> showSongEditor(
  BuildContext context,
  SongModel? existing,
  Future<String?> Function() pickAudio,
) {
    final titleCtrl = TextEditingController(text: existing?.title ?? '');
    final bpmCtrl = TextEditingController(text: '${existing?.bpm ?? 120}');
    final notesCtrl = TextEditingController(text: existing?.notes ?? '');
    final midiPcCtrl = TextEditingController(
      text: existing?.midiProgramChange?.toString() ?? '',
    );
    var num = existing?.numerator ?? 4;
    var den = existing?.denominator ?? 4;
    var sub = existing?.subdivision ?? 0;
    var audioPath = existing?.audioPath;
    var splitPan = existing?.splitPanFoh ?? false;

    return showDialog<SongDraft>(
      context: context,
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setLocal) => AlertDialog(
          backgroundColor: AppColors.surface,
          title: Text(
            existing == null ? 'ADD SONG' : 'EDIT SONG',
            style: const TextStyle(color: AppColors.secondary),
          ),
          content: SingleChildScrollView(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                _field(titleCtrl, 'TITLE'),
                const SizedBox(height: 10),
                _field(bpmCtrl, 'BPM (30-300)', number: true),
                const SizedBox(height: 10),
                _dropdown(
                  label: 'TIME SIGNATURE',
                  value: '$num/$den',
                  items: [
                    for (final s in PatternPanel.signatures) '${s.$1}/${s.$2}',
                  ],
                  onChanged: (v) {
                    final parts = v.split('/');
                    setLocal(() {
                      num = int.parse(parts[0]);
                      den = int.parse(parts[1]);
                    });
                  },
                ),
                const SizedBox(height: 10),
                _dropdown(
                  label: 'SUBDIVISION',
                  value: PatternPanel.subdivisionLabels[sub],
                  items: PatternPanel.subdivisionLabels,
                  onChanged: (v) => setLocal(
                    () => sub = PatternPanel.subdivisionLabels.indexOf(v),
                  ),
                ),
                const SizedBox(height: 10),
                _field(midiPcCtrl, 'MIDI PROGRAM CHANGE (0-127, OPTIONAL)',
                    number: true),
                const SizedBox(height: 10),
                _field(notesCtrl, 'NOTES'),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(
                      child: OutlinedButton(
                        onPressed: () async {
                          final path = await pickAudio();
                          if (path != null) setLocal(() => audioPath = path);
                        },
                        child: Text(
                          audioPath == null ? 'PICK AUDIO' : 'CHANGE AUDIO',
                          style: const TextStyle(fontSize: 12),
                        ),
                      ),
                    ),
                  ],
                ),
                if (audioPath != null)
                  Padding(
                    padding: const EdgeInsets.only(top: 6),
                    child: Text(
                      audioPath!.split(RegExp(r'[/\\]')).last,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(color: AppColors.ok, fontSize: 11),
                    ),
                  ),
                SwitchListTile(
                  contentPadding: EdgeInsets.zero,
                  title: const Text(
                    'SPLIT PAN (L: CLICK / R: TRACK)',
                    style: TextStyle(color: AppColors.secondary, fontSize: 12),
                  ),
                  value: splitPan,
                  activeThumbColor: AppColors.background,
                  activeTrackColor: AppColors.primary,
                  onChanged: (v) => setLocal(() => splitPan = v),
                ),
              ],
            ),
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(ctx),
              child: const Text('CANCEL'),
            ),
            TextButton(
              onPressed: () {
                final bpm = int.tryParse(bpmCtrl.text.trim()) ?? 120;
                final title = titleCtrl.text.trim();
                final pcRaw = midiPcCtrl.text.trim();
                final pc = pcRaw.isEmpty
                    ? null
                    : int.tryParse(pcRaw)?.clamp(0, 127);
                Navigator.pop(
                  ctx,
                  SongDraft(
                    title: title.isEmpty ? 'UNTITLED' : title.toUpperCase(),
                    bpm: bpm.clamp(30, 300),
                    numerator: num,
                    denominator: den,
                    subdivision: sub,
                    audioPath: audioPath,
                    splitPanFoh: splitPan,
                    notes: notesCtrl.text.trim(),
                    midiProgramChange: pc,
                  ),
                );
              },
              child: const Text('SAVE'),
            ),
          ],
        ),
      ),
    );
  }

  Widget _field(TextEditingController c, String label, {bool number = false}) {
    return TextField(
      controller: c,
      keyboardType: number ? TextInputType.number : TextInputType.text,
      style: const TextStyle(color: AppColors.secondary),
      decoration: InputDecoration(
        labelText: label,
        labelStyle: const TextStyle(color: AppColors.dim),
      ),
    );
  }

  Widget _dropdown({
    required String label,
    required String value,
    required List<String> items,
    required ValueChanged<String> onChanged,
  }) {
    return DropdownButtonFormField<String>(
      initialValue: value,
      dropdownColor: AppColors.elevated,
      style: const TextStyle(color: AppColors.secondary),
      decoration: InputDecoration(
        labelText: label,
        labelStyle: const TextStyle(color: AppColors.dim),
      ),
      items: [
        for (final i in items)
          DropdownMenuItem(value: i, child: Text(i)),
      ],
      onChanged: (v) {
        if (v != null) onChanged(v);
      },
    );
  }
