/// Mesmo cálculo do portal e do painel: palavras ÷ 200, mínimo 1 minuto.
const _wordsPerMinute = 200;

int wordsOf(String body) {
  final plain = body
      .replaceAllMapped(RegExp(r'\[([^\]]+)\]\([^)]*\)'), (m) => m[1] ?? '')
      .replaceAll(RegExp(r'^(### |> |- )', multiLine: true), '')
      .replaceAll(RegExp(r'\*+'), '');
  return plain.split(RegExp(r'\s+')).where((w) => w.isNotEmpty).length;
}

int readMinutes(int words) {
  final minutes = (words / _wordsPerMinute).ceil();
  return minutes < 1 ? 1 : minutes;
}
