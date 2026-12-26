part of 'session_hub_screen.dart';

mixin _SessionHubMidi on _SessionHubBase {
  final MidiService _midi = MidiService.instance;

  Future<void> _initMidi() async {
    _midi.addListener(_onMidiChanged);
    await _midi.init();
  }

  void _disposeMidi() {
    _midi.removeListener(_onMidiChanged);
  }

  void _onMidiChanged() {
    if (mounted) setState(() {});
  }

  Future<void> _scanMidi() async {
    await _midi.init();
    await _midi.scanDevices();
  }

  Future<void> _tapMidiDevice(MidiDevice d) async {
    if (d.connected || d.id == _midi.connectedDeviceId) {
      await _midi.disconnect();
    } else {
      await _midi.connect(d);
    }
  }

  Widget _buildMidiSection() {
    final devices = _midi.devices;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const SessionSectionTitle('MIDI OUTPUT'),
        Container(
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            color: AppColors.surface,
            borderRadius: BorderRadius.circular(10),
            border: Border.all(color: AppColors.border, width: 1),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              SwitchListTile(
                contentPadding: EdgeInsets.zero,
                title: const Text(
                  'ENABLE MIDI OUT',
                  style: TextStyle(
                    color: AppColors.secondary,
                    fontSize: 13,
                    fontWeight: FontWeight.w800,
                    letterSpacing: 0.8,
                  ),
                ),
                subtitle: const Text(
                  '24 PPQN clock, start/stop, program change',
                  style: TextStyle(color: AppColors.dim, fontSize: 11),
                ),
                value: _midi.enabled,
                activeThumbColor: AppColors.background,
                activeTrackColor: AppColors.primary,
                onChanged: (v) => _midi.setEnabled(v),
              ),
              const SizedBox(height: 6),
              SizedBox(
                height: 48,
                child: OutlinedButton.icon(
                  onPressed: _scanMidi,
                  icon: const Icon(Icons.refresh, size: 18),
                  label: const Text(
                    'SCAN MIDI DEVICES',
                    style: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w800,
                      letterSpacing: 0.8,
                    ),
                  ),
                  style: OutlinedButton.styleFrom(
                    foregroundColor: AppColors.secondary,
                    side: const BorderSide(color: AppColors.border),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(8),
                    ),
                  ),
                ),
              ),
              const SizedBox(height: 10),
              _midiChannelSelector(),
              const SizedBox(height: 8),
              if (devices.isEmpty)
                const Text(
                  'No MIDI devices found. Connect USB-OTG or Bluetooth MIDI.',
                  style: TextStyle(color: AppColors.dim, fontSize: 12),
                )
              else
                for (final d in devices) _midiDeviceTile(d),
            ],
          ),
        ),
      ],
    );
  }

  Widget _midiChannelSelector() {
    return Row(
      children: [
        const Text(
          'MIDI CHANNEL',
          style: TextStyle(
            color: AppColors.dim,
            fontSize: 11,
            letterSpacing: 1.2,
            fontWeight: FontWeight.w700,
          ),
        ),
        const Spacer(),
        DropdownButton<int>(
          value: _midi.channel,
          dropdownColor: AppColors.elevated,
          style: const TextStyle(
            color: AppColors.secondary,
            fontSize: 13,
            fontWeight: FontWeight.w800,
          ),
          underline: const SizedBox.shrink(),
          items: [
            for (var c = 1; c <= 16; c++)
              DropdownMenuItem(value: c, child: Text('CH $c')),
          ],
          onChanged: (v) {
            if (v != null) _midi.setChannel(v);
          },
        ),
      ],
    );
  }

  Widget _midiDeviceTile(MidiDevice d) {
    final connected = d.connected || d.id == _midi.connectedDeviceId;
    return Padding(
      padding: const EdgeInsets.only(top: 6),
      child: InkWell(
        onTap: () => _tapMidiDevice(d),
        child: Container(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 10),
          decoration: BoxDecoration(
            color: AppColors.elevated,
            borderRadius: BorderRadius.circular(8),
            border: Border.all(
              color: connected ? AppColors.ok : AppColors.border,
              width: 1,
            ),
          ),
          child: Row(
            children: [
              Icon(
                Icons.cable,
                size: 16,
                color: connected ? AppColors.ok : AppColors.dim,
              ),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  d.name,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    color: AppColors.secondary,
                    fontSize: 13,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
              Text(
                connected ? 'CONNECTED' : 'CONNECT',
                style: TextStyle(
                  color: connected ? AppColors.ok : AppColors.dim,
                  fontSize: 11,
                  fontWeight: FontWeight.w800,
                  letterSpacing: 0.8,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
