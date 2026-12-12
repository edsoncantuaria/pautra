import 'package:flutter/material.dart';

/// App neutro denso e quieto, como o painel: neutros quentes e o rubi só como acento. A fonte do portal (Newsreader) entra pelo pacote de fontes do sistema quando disponível.
class KronelColors {
  static const paper = Color(0xFFE9E4DC);
  static const sheet = Color(0xFFFCFAF7);
  static const ink = Color(0xFF211A16);
  static const ink2 = Color(0xFF57504A);
  static const ruby = Color(0xFFA30E4A);
  static const rule = Color(0xFFD8D0C6);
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
      indicatorColor: Color(0xFFF3E3D8),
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
        borderRadius: BorderRadius.all(Radius.circular(6)),
        borderSide: BorderSide(color: KronelColors.ink),
      ),
    ),
    chipTheme: const ChipThemeData(
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.all(Radius.circular(6))),
      side: BorderSide(color: KronelColors.ink),
    ),
  );
}
