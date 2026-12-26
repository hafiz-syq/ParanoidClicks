/// A song preset in the local library.
class SongModel {
  const SongModel({
    required this.id,
    required this.title,
    required this.bpm,
    required this.numerator,
    required this.denominator,
    this.subdivision = 0,
    this.audioPath,
    this.splitPanFoh = false,
    this.notes = '',
    this.midiProgramChange,
  });

  final String id;
  final String title;
  final int bpm;
  final int numerator;
  final int denominator;
  final int subdivision;
  final String? audioPath;
  final bool splitPanFoh;
  final String notes;

  /// Optional MIDI Program Change (0-127) sent when this song loads.
  final int? midiProgramChange;

  static const List<String> subdivisionLabels = [
    'Quarter',
    'Eighth',
    'Triplet',
    'Sixteenth',
    'Dotted 8th',
  ];

  String get timeSignatureLabel => '$numerator/$denominator';

  String get subdivisionLabel =>
      subdivisionLabels[subdivision.clamp(0, subdivisionLabels.length - 1)];

  String get audioFileName {
    final p = audioPath;
    if (p == null || p.isEmpty) return 'NO TRACK';
    final parts = p.split(RegExp(r'[/\\]'));
    return parts.isEmpty ? p : parts.last;
  }

  SongModel copyWith({
    String? id,
    String? title,
    int? bpm,
    int? numerator,
    int? denominator,
    int? subdivision,
    String? audioPath,
    bool? splitPanFoh,
    String? notes,
    int? midiProgramChange,
  }) {
    return SongModel(
      id: id ?? this.id,
      title: title ?? this.title,
      bpm: bpm ?? this.bpm,
      numerator: numerator ?? this.numerator,
      denominator: denominator ?? this.denominator,
      subdivision: subdivision ?? this.subdivision,
      audioPath: audioPath ?? this.audioPath,
      splitPanFoh: splitPanFoh ?? this.splitPanFoh,
      notes: notes ?? this.notes,
      midiProgramChange: midiProgramChange ?? this.midiProgramChange,
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'title': title,
        'bpm': bpm,
        'numerator': numerator,
        'denominator': denominator,
        'subdivision': subdivision,
        'audioPath': audioPath,
        'splitPanFoh': splitPanFoh,
        'notes': notes,
        'midiProgramChange': midiProgramChange,
      };

  factory SongModel.fromJson(Map<String, dynamic> j) {
    final rawPc = j['midiProgramChange'];
    return SongModel(
      id: (j['id'] ?? '').toString(),
      title: (j['title'] ?? 'UNTITLED').toString(),
      bpm: ((j['bpm'] as num?) ?? 120).round().clamp(30, 300),
      numerator: ((j['numerator'] as num?) ?? 4).round().clamp(1, 16),
      denominator: ((j['denominator'] as num?) ?? 4).round().clamp(1, 16),
      subdivision: ((j['subdivision'] as num?) ?? 0).round().clamp(0, 4),
      audioPath: j['audioPath'] as String?,
      splitPanFoh: j['splitPanFoh'] == true,
      notes: (j['notes'] ?? '').toString(),
      midiProgramChange: rawPc == null
          ? null
          : ((rawPc as num).round()).clamp(0, 127),
    );
  }
}
