import 'package:flutter/material.dart';

/// Mesma paleta do portal: papel, tinta e o rubi dos botões. A fonte do portal (Newsreader) entra pelo pacote de fontes do sistema quando disponível.
class TiragemColors {
  static const paper = Color(0xFFFBE5D3);
  static const sheet = Color(0xFFFFF6EC);
  static const ink = Color(0xFF2A1D17);
  static const ink2 = Color(0xFF5A4439);
  static const ruby = Color(0xFFB01050);
  static const rule = Color(0xFFD9BBA3);
}

ThemeData tiragemTheme() {
  const fonts = ['Newsreader', 'Georgia', 'serif'];
  final scheme =
      ColorScheme.fromSeed(
        seedColor: TiragemColors.ruby,
        brightness: Brightness.light,
      ).copyWith(
        primary: TiragemColors.ruby,
        onPrimary: Colors.white,
        surface: TiragemColors.paper,
        onSurface: TiragemColors.ink,
        outline: TiragemColors.rule,
      );
  return ThemeData(
    useMaterial3: true,
    colorScheme: scheme,
    scaffoldBackgroundColor: TiragemColors.paper,
    fontFamilyFallback: fonts,
    appBarTheme: const AppBarTheme(
      backgroundColor: TiragemColors.paper,
      foregroundColor: TiragemColors.ink,
      elevation: 0,
      scrolledUnderElevation: 0,
    ),
    navigationBarTheme: const NavigationBarThemeData(
      backgroundColor: TiragemColors.sheet,
      indicatorColor: TiragemColors.paper,
    ),
    dividerTheme: const DividerThemeData(
      color: TiragemColors.rule,
      space: 1,
      thickness: 1,
    ),
    inputDecorationTheme: const InputDecorationTheme(
      filled: true,
      fillColor: TiragemColors.sheet,
      border: OutlineInputBorder(
        borderRadius: BorderRadius.zero,
        borderSide: BorderSide(color: TiragemColors.ink),
      ),
    ),
    chipTheme: const ChipThemeData(
      shape: RoundedRectangleBorder(),
      side: BorderSide(color: TiragemColors.ink),
    ),
  );
}
