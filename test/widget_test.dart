// ignore: deprecated_member_use
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:paranoid_clicks/theme/app_colors.dart';

void main() {
  test('design palette uses high-contrast stage colors', () {
    expect(AppColors.background, const Color(0xFF0D0D0E));
    expect(AppColors.surface, const Color(0xFF161618));
    expect(AppColors.primary, const Color(0xFFFF3B00));
    expect(AppColors.secondary, const Color(0xFFF5F5F5));
  });
}
