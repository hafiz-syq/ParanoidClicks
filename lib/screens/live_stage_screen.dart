import 'dart:math' as math;

// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter/scheduler.dart';
import 'package:wakelock_plus/wakelock_plus.dart';

import '../src/rust/api.dart';
import '../theme/app_colors.dart';
import '../widgets/beat_bar.dart';
import '../widgets/bpm_panel.dart';
import '../widgets/mixer_panel.dart';
import '../widgets/stage_buttons.dart';

part 'live_stage_actions.dart';
part 'live_stage_widgets.dart';

class _SongPreset {
  const _SongPreset(this.title, this.bpm, this.numerator, this.denominator);

  final String title;
  final int bpm;
  final int numerator;
  final int denominator;
}

mixin _LiveStageBase on State<LiveStageScreen> {
  List<_SongPreset> get _songs => const [
        _SongPreset('WARM UP', 120, 4, 4),
        _SongPreset('NIGHT DRIVE', 129, 4, 4),
        _SongPreset('ODD METER', 140, 5, 4),
      ];

  int _songIndex = 0;
  int _bpm = 120;
  int _numerator = 4;
  int _denominator = 4;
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

  _SongPreset get _song => _songs[_songIndex];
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
        _LiveStageActions,
        _LiveStageWidgets {
  @override
  void initState() {
    super.initState();
    _ticker = createTicker(_onFrame)..start();
    _syncInitialState();
  }

  @override
  void dispose() {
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
                    const SizedBox(height: 20),
                    BpmPanel(
                      bpm: _bpm,
                      enabled: !_isFollower,
                      onDecrease: () => _changeBpm(_bpm - 1),
                      onIncrease: () => _changeBpm(_bpm + 1),
                      onTap: _tapTempo,
                    ),
                    const SizedBox(height: 20),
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
