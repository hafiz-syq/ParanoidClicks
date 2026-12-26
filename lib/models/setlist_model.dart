/// An ordered list of song ids for live performance.
class SetlistModel {
  const SetlistModel({
    required this.id,
    required this.name,
    required this.songIds,
  });

  final String id;
  final String name;
  final List<String> songIds;

  SetlistModel copyWith({String? id, String? name, List<String>? songIds}) {
    return SetlistModel(
      id: id ?? this.id,
      name: name ?? this.name,
      songIds: songIds ?? this.songIds,
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'name': name,
        'songIds': songIds,
      };

  factory SetlistModel.fromJson(Map<String, dynamic> j) {
    final raw = j['songIds'];
    final ids = raw is List ? raw.map((e) => e.toString()).toList() : <String>[];
    return SetlistModel(
      id: (j['id'] ?? '').toString(),
      name: (j['name'] ?? 'SETLIST').toString(),
      songIds: ids,
    );
  }
}
