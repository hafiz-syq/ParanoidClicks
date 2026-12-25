import 'dart:async';

// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:wakelock_plus/wakelock_plus.dart';

import '../src/rust/api.dart';
import '../theme/app_colors.dart';

class _SongPreset {
  const _SongPreset(this.title, this.bpm, this.numerator, this.denominator);

  final String title;
  final double bpm;
  final int numerator;
  final int denominator;
}

class LiveStageScreen extends StatefulWidget {
  const LiveStageScreen({super.key});

  @override
  State<LiveStageScreen> createState() => _LiveStageScreenState();
}

class _LiveStageScreenState extends State<LiveStageScreen> {
  static const List<_SongPreset> _songs = [
    _SongPreset('WARM UP', 120.0, 4, 4),
    _SongPreset('NIGHT DRIVE', 128.5, 4, 4),
    _SongPreset('ODD METER', 140.0, 5, 4),
  ];

  int _songIndex = 0;
  double _bpm = 120.0;
  int _numerator = 4;
  int _denominator = 4;
  int _currentBeat = 0;
  bool _isPlaying = false;
  bool _busy = false;

  double _clickVol = 85.0;
  double _trackVol = 80.0;
  bool _splitPan = false;

  Timer? _beatTimer;
  bool _beatPollInFlight = false;
  final List<int> _tapTimestampsMs = [];

  _SongPreset get _song => _songs[_songIndex];

  @override
  void initState() {
    super.initState();
    _beatTimer = Timer.periodic(
      const Duration(milliseconds: 20),
      (_) => _pollBeat(),
    );
    _syncInitialState();
  }

  @override
  void dispose() {
    _beatTimer?.cancel();
    WakelockPlus.disable();
    super.dispose();
  }

  Future<void> _syncInitialState() async {
    try {
      await setBpm(bpm: _bpm);
      await setTimeSignature(
        numerator: _numerator,
        denominator: _denominator,
      );
      await setMixer(
        clickVol: _clickVol.round(),
        trackVol: _trackVol.round(),
        splitPanFoh: _splitPan,
      );
    } catch (_) {
      // Engine may not be ready yet; controls will retry on change.
    }
  }

  Future<void> _pollBeat() async {
    if (!_isPlaying || _beatPollInFlight) return;
    _beatPollInFlight = true;
    try {
      final beat = await getCurrentBeat();
      if (mounted && beat != _currentBeat) {
        setState(() => _currentBeat = beat);
      }
    } catch (_) {
      // Ignore transient FFI errors while the engine is starting/stopping.
    } finally {
      _beatPollInFlight = false;
    }
  }

  void _showError(String message) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(message),
        backgroundColor: AppColors.warning,
      ),
    );
  }

  Future<void> _toggleTransport() async {
    if (_busy) return;
    setState(() => _busy = true);
    try {
      if (_isPlaying) {
        await stopEngine();
        await WakelockPlus.disable();
        if (mounted) {
          setState(() {
            _isPlaying = false;
            _currentBeat = 0;
          });
        }
      } else {
        await startEngine();
        await WakelockPlus.enable();
        if (mounted) {
          setState(() {
            _isPlaying = true;
            _currentBeat = 0;
          });
        }
      }
    } catch (e) {
      _showError('Audio error: $e');
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _changeBpm(double next) async {
    final clamped = next.clamp(30.0, 300.0);
    final rounded = (clamped * 10).round() / 10.0;
    setState(() => _bpm = rounded);
    try {
      await setBpm(bpm: rounded);
    } catch (_) {}
  }

  Future<void> _tapTempo() async {
    final now = DateTime.now().millisecondsSinceEpoch;
    if (_tapTimestampsMs.isNotEmpty && now - _tapTimestampsMs.last > 2000) {
      _tapTimestampsMs.clear();
    }
    _tapTimestampsMs.add(now);
    if (_tapTimestampsMs.length > 8) {
      _tapTimestampsMs.removeAt(0);
    }
    if (_tapTimestampsMs.length < 2) return;

    var total = 0;
    for (var i = 1; i < _tapTimestampsMs.length; i++) {
      total += _tapTimestampsMs[i] - _tapTimestampsMs[i - 1];
    }
    final avgMs = total / (_tapTimestampsMs.length - 1);
    if (avgMs <= 0) return;
    await _changeBpm(60000.0 / avgMs);
  }

  Future<void> _selectSong(int delta) async {
    final nextIndex = (_songIndex + delta) % _songs.length;
    final next = _songs[nextIndex];
    setState(() {
      _songIndex = nextIndex;
      _bpm = next.bpm;
      _numerator = next.numerator;
      _denominator = next.denominator;
      _currentBeat = 0;
    });
    try {
      await setBpm(bpm: next.bpm);
      await setTimeSignature(
        numerator: next.numerator,
        denominator: next.denominator,
      );
    } catch (_) {}
  }

  Future<void> _updateMixer() async {
    try {
      await setMixer(
        clickVol: _clickVol.round(),
        trackVol: _trackVol.round(),
        splitPanFoh: _splitPan,
      );
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AppColors.background,
      body: SafeArea(
        child: Column(
          children: [
            _buildTopBar(),
            Expanded(
              child: SingleChildScrollView(
                padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    _buildBeatBar(),
                    const SizedBox(height: 20),
                    _buildBpmPanel(),
                    const SizedBox(height: 20),
                    _buildMiniMixer(),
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

  // ---------------------------------------------------------------------------
  // Top: active song name + PREV / NEXT
  // ---------------------------------------------------------------------------
  Widget _buildTopBar() {
    return Container(
      padding: const EdgeInsets.fromLTRB(16, 10, 16, 10),
      decoration: const BoxDecoration(
        color: AppColors.surface,
        border: Border(
          bottom: BorderSide(color: AppColors.border, width: 1),
        ),
      ),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'NOW PLAYING',
                  style: TextStyle(
                    color: AppColors.dim,
                    fontSize: 11,
                    letterSpacing: 1.5,
                    fontWeight: FontWeight.w700,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  _song.title,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    color: AppColors.secondary,
                    fontSize: 20,
                    fontWeight: FontWeight.w800,
                    letterSpacing: 0.5,
                    fontFeatures: [FontFeature.tabularFigures()],
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: 12),
          _BuildNavButton(
            label: 'PREV',
            icon: Icons.skip_previous,
            onTap: () => _selectSong(-1),
          ),
          const SizedBox(width: 8),
          _BuildNavButton(
            label: 'NEXT',
            icon: Icons.skip_next,
            onTap: () => _selectSong(1),
          ),
        ],
      ),
    );
  }

  // ---------------------------------------------------------------------------
  // Visual Beat Bar
  // ---------------------------------------------------------------------------
  Widget _buildBeatBar() {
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
              '$_numerator/$_denominator',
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
          children: List.generate(_numerator, (i) {
            final isActive = _isPlaying && i == _currentBeat;
            final isDownbeat = i == 0;
            Color color;
            if (isActive) {
              color = isDownbeat ? AppColors.primary : AppColors.secondary;
            } else {
              color = AppColors.dim;
            }
            return Expanded(
              child: Padding(
                padding: EdgeInsets.only(right: i == _numerator - 1 ? 0 : 6),
                child: AnimatedContainer(
                  duration: const Duration(milliseconds: 60),
                  height: 72,
                  decoration: BoxDecoration(
                    color: color,
                    borderRadius: BorderRadius.circular(6),
                    border: Border.all(
                      color: isActive ? color : AppColors.border,
                      width: 1,
                    ),
                  ),
                  alignment: Alignment.center,
                  child: Text(
                    '${i + 1}',
                    style: TextStyle(
                      color: isActive
                          ? (isDownbeat ? AppColors.background : AppColors.background)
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

  // ---------------------------------------------------------------------------
  // BPM + Tap Tempo
  // ---------------------------------------------------------------------------
  Widget _buildBpmPanel() {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: AppColors.border, width: 1),
      ),
      child: Column(
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.center,
            children: [
              _BuildRoundButton(
                label: '\u2212',
                semanticLabel: 'Decrease BPM',
                onTap: () => _changeBpm(_bpm - 1.0),
              ),
              Expanded(
                child: Column(
                  children: [
                    Text(
                      _bpm % 1 == 0
                          ? _bpm.toStringAsFixed(0)
                          : _bpm.toStringAsFixed(1),
                      style: const TextStyle(
                        color: AppColors.secondary,
                        fontSize: 56,
                        height: 1.0,
                        fontWeight: FontWeight.w800,
                        fontFeatures: [FontFeature.tabularFigures()],
                      ),
                    ),
                    const SizedBox(height: 4),
                    const Text(
                      'BPM',
                      style: TextStyle(
                        color: AppColors.primary,
                        fontSize: 13,
                        letterSpacing: 2.0,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                  ],
                ),
              ),
              _BuildRoundButton(
                label: '+',
                semanticLabel: 'Increase BPM',
                onTap: () => _changeBpm(_bpm + 1.0),
              ),
            ],
          ),
          const SizedBox(height: 16),
          SizedBox(
            width: double.infinity,
            height: 56,
            child: ElevatedButton(
              onPressed: _tapTempo,
              style: ElevatedButton.styleFrom(
                backgroundColor: AppColors.elevated,
                foregroundColor: AppColors.secondary,
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(8),
                  side: const BorderSide(color: AppColors.border, width: 1),
                ),
                elevation: 0,
              ),
              child: const Text(
                'TAP',
                style: TextStyle(
                  fontSize: 20,
                  fontWeight: FontWeight.w800,
                  letterSpacing: 3.0,
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  // ---------------------------------------------------------------------------
  // Mini Mixer
  // ---------------------------------------------------------------------------
  Widget _buildMiniMixer() {
    return Container(
      padding: const EdgeInsets.fromLTRB(16, 14, 16, 14),
      decoration: BoxDecoration(
        color: AppColors.surface,
        borderRadius: BorderRadius.circular(10),
        border: Border.all(color: AppColors.border, width: 1),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          const Text(
            'MIXER',
            style: TextStyle(
              color: AppColors.dim,
              fontSize: 11,
              letterSpacing: 1.5,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 10),
          _buildVolumeSlider(
            label: 'CLICK VOL',
            value: _clickVol,
            onChanged: (v) {
              setState(() => _clickVol = v);
              _updateMixer();
            },
          ),
          const SizedBox(height: 6),
          _buildVolumeSlider(
            label: 'TRACK VOL',
            value: _trackVol,
            onChanged: (v) {
              setState(() => _trackVol = v);
              _updateMixer();
            },
          ),
          const SizedBox(height: 8),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
            decoration: BoxDecoration(
              color: AppColors.elevated,
              borderRadius: BorderRadius.circular(8),
              border: Border.all(color: AppColors.border, width: 1),
            ),
            child: Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: const [
                      Text(
                        'SPLIT PAN',
                        style: TextStyle(
                          color: AppColors.secondary,
                          fontSize: 13,
                          fontWeight: FontWeight.w800,
                          letterSpacing: 1.0,
                        ),
                      ),
                      SizedBox(height: 2),
                      Text(
                        'L: CLICK / R: TRACK',
                        style: TextStyle(
                          color: AppColors.dim,
                          fontSize: 11,
                          fontWeight: FontWeight.w600,
                          letterSpacing: 0.8,
                        ),
                      ),
                    ],
                  ),
                ),
                Switch(
                  value: _splitPan,
                  onChanged: (v) {
                    setState(() => _splitPan = v);
                    _updateMixer();
                  },
                  activeThumbColor: AppColors.background,
                  activeTrackColor: AppColors.primary,
                  inactiveThumbColor: AppColors.secondary,
                  inactiveTrackColor: AppColors.dim,
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildVolumeSlider({
    required String label,
    required double value,
    required ValueChanged<double> onChanged,
  }) {
    return Row(
      children: [
        SizedBox(
          width: 82,
          child: Text(
            label,
            style: const TextStyle(
              color: AppColors.secondary,
              fontSize: 12,
              fontWeight: FontWeight.w700,
              letterSpacing: 0.5,
            ),
          ),
        ),
        Expanded(
          child: SliderTheme(
            data: SliderTheme.of(context).copyWith(
              trackHeight: 10,
              activeTrackColor: AppColors.primary,
              inactiveTrackColor: AppColors.dim,
              thumbColor: AppColors.secondary,
              thumbShape: const RoundSliderThumbShape(enabledThumbRadius: 12),
              overlayShape: const RoundSliderOverlayShape(overlayRadius: 22),
              overlayColor: AppColors.primary.withValues(alpha: 0.2),
            ),
            child: Slider(
              value: value,
              min: 0,
              max: 100,
              onChanged: onChanged,
            ),
          ),
        ),
        SizedBox(
          width: 36,
          child: Text(
            '${value.round()}',
            textAlign: TextAlign.right,
            style: const TextStyle(
              color: AppColors.secondary,
              fontSize: 13,
              fontWeight: FontWeight.w700,
              fontFeatures: [FontFeature.tabularFigures()],
            ),
          ),
        ),
      ],
    );
  }

  // ---------------------------------------------------------------------------
  // Transport
  // ---------------------------------------------------------------------------
  Widget _buildTransport() {
    final playing = _isPlaying;
    return Container(
      padding: const EdgeInsets.fromLTRB(16, 10, 16, 14),
      decoration: const BoxDecoration(
        color: AppColors.surface,
        border: Border(
          top: BorderSide(color: AppColors.border, width: 1),
        ),
      ),
      child: SizedBox(
        width: double.infinity,
        height: 80,
        child: ElevatedButton(
          onPressed: _busy ? null : _toggleTransport,
          style: ElevatedButton.styleFrom(
            backgroundColor:
                playing ? AppColors.warning : AppColors.primary,
            foregroundColor: playing ? AppColors.secondary : AppColors.background,
            disabledBackgroundColor: AppColors.elevated,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(10),
            ),
            elevation: 0,
          ),
          child: Text(
            playing ? 'STOP' : 'START',
            style: const TextStyle(
              fontSize: 28,
              fontWeight: FontWeight.w900,
              letterSpacing: 4.0,
            ),
          ),
        ),
      ),
    );
  }
}

class _BuildNavButton extends StatelessWidget {
  const _BuildNavButton({
    required this.label,
    required this.icon,
    required this.onTap,
  });

  final String label;
  final IconData icon;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return SizedBox(
      height: 52,
      child: OutlinedButton.icon(
        onPressed: onTap,
        icon: Icon(icon, size: 18),
        label: Text(
          label,
          style: const TextStyle(
            fontSize: 12,
            fontWeight: FontWeight.w800,
            letterSpacing: 1.0,
          ),
        ),
        style: OutlinedButton.styleFrom(
          foregroundColor: AppColors.secondary,
          backgroundColor: AppColors.elevated,
          side: const BorderSide(color: AppColors.border, width: 1),
          padding: const EdgeInsets.symmetric(horizontal: 12),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(8),
          ),
        ),
      ),
    );
  }
}

class _BuildRoundButton extends StatelessWidget {
  const _BuildRoundButton({
    required this.label,
    required this.semanticLabel,
    required this.onTap,
  });

  final String label;
  final String semanticLabel;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Semantics(
      label: semanticLabel,
      button: true,
      child: SizedBox(
        width: 64,
        height: 64,
        child: ElevatedButton(
          onPressed: onTap,
          style: ElevatedButton.styleFrom(
            backgroundColor: AppColors.elevated,
            foregroundColor: AppColors.secondary,
            padding: EdgeInsets.zero,
            elevation: 0,
            shape: RoundedRectangleBorder(
              borderRadius: BorderRadius.circular(10),
              side: const BorderSide(color: AppColors.border, width: 1),
            ),
          ),
          child: Text(
            label,
            style: const TextStyle(
              fontSize: 30,
              fontWeight: FontWeight.w800,
              height: 1.0,
            ),
          ),
        ),
      ),
    );
  }
}
