import 'dart:async';

// ignore: deprecated_member_use
import 'package:flutter/material.dart';

import 'package:flutter_midi_command/flutter_midi_command.dart';

import '../services/midi_service.dart';
import '../src/rust/api.dart';
import '../src/rust/sync.dart';
import '../theme/app_colors.dart';
import '../widgets/peer_tiles.dart';
import '../widgets/session_widgets.dart';

part 'session_hub_actions.dart';
part 'session_hub_midi.dart';
part 'session_hub_sections.dart';
part 'session_hub_widgets.dart';

const _deviceFollower = 'FOLLOWER';
const _deviceHost = 'HOST';

mixin _SessionHubBase on State<SessionHubScreen> {
  int _mode = 0; // 0 STANDALONE, 1 HOST, 2 JOIN
  SyncStatus? _status;
  List<ConnectedPeer> _peers = const [];
  List<DiscoveredHost> _hosts = const [];
  final TextEditingController _urlController = TextEditingController();
  Timer? _timer;
  bool _busy = false;
  bool _polling = false;

  Future<void> _refresh() async {
    if (_polling) return;
    _polling = true;
    try {
      final s = await getSyncStatus();
      final p = await getConnectedPeers();
      final h = await getDiscoveredHosts();
      if (!mounted) return;
      setState(() {
        _status = s;
        _peers = p;
        _hosts = h;
        _mode = s.mode == 'host' ? 1 : (s.mode == 'client' ? 2 : 0);
      });
    } catch (_) {
    } finally {
      _polling = false;
    }
  }
}

class SessionHubScreen extends StatefulWidget {
  const SessionHubScreen({super.key});

  @override
  State<SessionHubScreen> createState() => _SessionHubScreenState();
}

class _SessionHubScreenState extends State<SessionHubScreen>
    with
        _SessionHubBase,
        _SessionHubActions,
        _SessionHubWidgets,
        _SessionHubSections,
        _SessionHubMidi {
  @override
  void initState() {
    super.initState();
    _timer = Timer.periodic(
      const Duration(milliseconds: 600),
      (_) => _refresh(),
    );
    _refresh();
    _initMidi();
  }

  @override
  void dispose() {
    _disposeMidi();
    _timer?.cancel();
    _urlController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final s = _status;
    return Scaffold(
      backgroundColor: AppColors.background,
      body: SafeArea(
        child: Column(
          children: [
            _buildHeader(s),
            Expanded(
              child: SingleChildScrollView(
                padding: const EdgeInsets.fromLTRB(16, 12, 16, 20),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    _buildModeSelector(),
                    const SizedBox(height: 14),
                    _buildStatusCard(s),
                    if (_mode == 1) ..._buildHostSection(),
                    if (_mode == 2) ..._buildJoinSection(s),
                    const SizedBox(height: 4),
                    _buildMidiSection(),
                  ],
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
