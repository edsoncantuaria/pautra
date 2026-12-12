import 'package:flutter/material.dart';

/// Mesma paleta do portal: papel, tinta e o rubi dos botões. A fonte do portal (Newsreader) entra pelo pacote de fontes do sistema quando disponível.
class KronelColors {
  static const paper = Color(0xFFF3C6A5);
  static const sheet = Color(0xFFFFF3E6);
  static const ink = Color(0xFF2A1D17);
  static const ink2 = Color(0xFF5A4439);
  static const ruby = Color(0xFFB01050);
  static const rule = Color(0xFFD9BBA3);
}

ThemeData kronelTheme() {
  const fonts = ['Newsreader', 'Georgia', 'serif'];
  final scheme =
      ColorScheme.fromSeed(
        seedColor: KronelColors.ruby,
        brightness: Brightness.light,
      ).copyWith(
        primary: KronelColors.ruby,
        onPrimary: Colors.white,
        surface: KronelColors.paper,
        onSurface: KronelColors.ink,
        outline: KronelColors.rule,
      );
  return ThemeData(
    useMaterial3: true,
    colorScheme: scheme,
    scaffoldBackgroundColor: KronelColors.paper,
    fontFamilyFallback: fonts,
    appBarTheme: const AppBarTheme(
      backgroundColor: KronelColors.paper,
      foregroundColor: KronelColors.ink,
      elevation: 0,
      scrolledUnderElevation: 0,
    ),
    navigationBarTheme: const NavigationBarThemeData(
      backgroundColor: KronelColors.sheet,
      indicatorColor: KronelColors.paper,
    ),
    dividerTheme: const DividerThemeData(
      color: KronelColors.rule,
      space: 1,
      thickness: 1,
    ),
    inputDecorationTheme: const InputDecorationTheme(
      filled: true,
      fillColor: KronelColors.sheet,
      border: OutlineInputBorder(
        borderRadius: BorderRadius.zero,
        borderSide: BorderSide(color: KronelColors.ink),
      ),
    ),
    chipTheme: const ChipThemeData(
      shape: RoundedRectangleBorder(),
      side: BorderSide(color: KronelColors.ink),
    ),
  );
}
