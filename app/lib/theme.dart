import 'package:flutter/material.dart';

/// App neutro denso e quieto, como o painel: neutros frios e o rubi só como acento. Inter entra pelo pacote de fontes do sistema quando disponível.
class PautraColors {
  static const paper = Color(0xFFF7F8FA);
  static const sheet = Color(0xFFFFFFFF);
  static const ink = Color(0xFF1A1D21);
  static const ink2 = Color(0xFF5F6B7A);
  static const ruby = Color(0xFFA30E4A);
  static const rule = Color(0xFFE3E6EA);
}

ThemeData pautraTheme() {
  const fonts = ['Inter', 'Roboto', 'sans-serif'];
  final scheme =
      ColorScheme.fromSeed(
        seedColor: PautraColors.ruby,
        brightness: Brightness.light,
      ).copyWith(
        primary: PautraColors.ruby,
        onPrimary: Colors.white,
        surface: PautraColors.paper,
        onSurface: PautraColors.ink,
        outline: PautraColors.rule,
      );
  return ThemeData(
    useMaterial3: true,
    colorScheme: scheme,
    scaffoldBackgroundColor: PautraColors.paper,
    fontFamilyFallback: fonts,
    appBarTheme: const AppBarTheme(
      backgroundColor: PautraColors.paper,
      foregroundColor: PautraColors.ink,
      elevation: 0,
      scrolledUnderElevation: 0,
    ),
    navigationBarTheme: const NavigationBarThemeData(
      backgroundColor: PautraColors.sheet,
      indicatorColor: Color(0xFFEEF0F3),
    ),
    dividerTheme: const DividerThemeData(
      color: PautraColors.rule,
      space: 1,
      thickness: 1,
    ),
    inputDecorationTheme: const InputDecorationTheme(
      filled: true,
      fillColor: PautraColors.sheet,
      border: OutlineInputBorder(
        borderRadius: BorderRadius.all(Radius.circular(6)),
        borderSide: BorderSide(color: PautraColors.ink),
      ),
    ),
    chipTheme: const ChipThemeData(
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.all(Radius.circular(6))),
      side: BorderSide(color: PautraColors.ink),
    ),
  );
}
