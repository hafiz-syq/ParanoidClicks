// ignore: deprecated_member_use
import 'package:flutter/material.dart';

import 'screens/main_shell.dart';
import 'services/midi_service.dart';
import 'src/rust/frb_generated.dart';
import 'theme/app_colors.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await RustLib.init();
  await MidiService.instance.init();
  runApp(const ParanoidClicksApp());
}

class ParanoidClicksApp extends StatelessWidget {
  const ParanoidClicksApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'ParanoidClicks',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        useMaterial3: true,
        brightness: Brightness.dark,
        scaffoldBackgroundColor: AppColors.background,
        colorScheme: const ColorScheme.dark(
          primary: AppColors.primary,
          onPrimary: AppColors.background,
          secondary: AppColors.secondary,
          onSecondary: AppColors.background,
          surface: AppColors.surface,
          onSurface: AppColors.secondary,
          error: AppColors.warning,
        ),
      ),
      home: const MainShell(),
    );
  }
}
