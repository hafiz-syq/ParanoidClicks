part of 'session_hub_screen.dart';

mixin _SessionHubActions on _SessionHubBase {
  void _snack(String msg) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(msg), backgroundColor: AppColors.warning),
    );
  }

  Future<void> _run(Future<void> Function() action) async {
    if (_busy) return;
    setState(() => _busy = true);
    try {
      await action();
    } catch (e) {
      _snack('Sync error: $e');
    } finally {
      if (mounted) setState(() => _busy = false);
      await _refresh();
    }
  }

  Future<void> _selectMode(int mode) {
    return _run(() async {
      await stopSync();
      if (mode == 1) {
        await startHost(deviceName: _deviceHost);
      } else if (mode == 2) {
        await startClientLan(deviceName: _deviceFollower);
      }
    });
  }

  Future<void> _joinManual() {
    return _run(() async {
      final raw = _urlController.text.trim();
      if (raw.isEmpty) {
        _snack('Enter LAN IP or ws:// URL');
        return;
      }
      var url = raw;
      if (!url.startsWith('ws://') && !url.startsWith('wss://')) {
        url = url.contains(':') ? 'ws://$url' : 'ws://$url:45455';
      }
      await stopSync();
      await startClientRemote(deviceName: _deviceFollower, url: url);
    });
  }
}
