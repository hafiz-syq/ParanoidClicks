import 'dart:math' as math;

// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter/scheduler.dart';
import 'package:wakelock_plus/wakelock_plus.dart';

import '../models/song_model.dart';
import '../services/midi_service.dart';
import '../services/storage_service.dart';
import '../src/rust/api.dart';
import '../theme/app_colors.dart';
import '../widgets/beat_bar.dart';
import '../widgets/bpm_panel.dart';
import '../widgets/mixer_panel.dart';
import '../widgets/pattern_panel.dart';
import '../widgets/stage_buttons.dart';

part 'live_stage_actions.dart';
part 'live_stage_songs.dart';
part 'live_stage_widgets.dart';

mixin _LiveStageBase on State<LiveStageScreen> {
  List<SongModel> _songs = const [];
  int _songIndex = 0;
  int _bpm = 120;
  int _numerator = 4;
  int _denominator = 4;
  int _subdivision = 0;
  int _currentBeat = 0;
  bool _isPlaying = false;
  bool _busy = false;
  double _clickVol = 85.0;
  double _trackVol = 80.0;
  bool _splitPan = false;
  bool _isFollower = false;

  Ticker? _ticker;
  Duration _lastFrameElapsed = Duration.zero;
  int _lastBeatTick = -1;
  double _beatFlash = 0.0;
  double _beatFlashElapsedMs = 0.0;
  double _pollAccumMs = 0.0;
  bool _pollInFlight = false;
  final List<int> _tapTimestampsMs = [];

  SongModel? get _song =>
      _songIndex >= 0 && _songIndex < _songs.length ? _songs[_songIndex] : null;

  String get _songTitle => _song?.title ?? 'NO SONG';
}

class LiveStageScreen extends StatefulWidget {
  const LiveStageScreen({super.key});

  @override
  State<LiveStageScreen> createState() => _LiveStageScreenState();
}

class _LiveStageScreenState extends State<LiveStageScreen>
    with
        SingleTickerProviderStateMixin,
        _LiveStageBase,
        _LiveStageSongs,
        _LiveStageActions,
        _LiveStageWidgets {
  @override
  void initState() {
    super.initState();
    _ticker = createTicker(_onFrame)..start();
    _syncInitialState();
    _initStage();
  }

  @override
  void dispose() {
    StorageService.instance.revision.removeListener(_onStoreChanged);
    _ticker?.dispose();
    WakelockPlus.disable();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      body: SafeArea(
        child: Column(
          children: [
            if (_isFollower) _buildFollowerBadge(),
            _buildTopBar(),
            Expanded(
              child: SingleChildScrollView(
                padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    BeatBar(
                      numerator: _numerator,
                      denominator: _denominator,
                      currentBeat: _currentBeat,
                      isPlaying: _isPlaying,
                      flash: _beatFlash,
                    ),
                    const SizedBox(height: 16),
                    PatternPanel(
                      numerator: _numerator,
                      denominator: _denominator,
                      subdivision: _subdivision,
                      enabled: !_isFollower,
                      onTimeSignature: _changeTimeSignature,
                      onSubdivision: _changeSubdivision,
                    ),
                    const SizedBox(height: 16),
                    BpmPanel(
                      bpm: _bpm,
                      enabled: !_isFollower,
                      onDecrease: () => _changeBpm(_bpm - 1),
                      onIncrease: () => _changeBpm(_bpm + 1),
                      onTap: _tapTempo,
                    ),
                    const SizedBox(height: 16),
                    MixerPanel(
                      clickVol: _clickVol,
                      trackVol: _trackVol,
                      splitPan: _splitPan,
                      onClickVol: (v) {
                        setState(() => _clickVol = v);
                        _updateMixer();
                      },
                      onTrackVol: (v) {
                        setState(() => _trackVol = v);
                        _updateMixer();
                      },
                      onSplitPan: (v) {
                        setState(() => _splitPan = v);
                        _updateMixer();
                      },
                    ),
                  ],
                ),
              ),
            ),
            _buildTransport(),
          ],
        ),
      ),
    );
  }
}
