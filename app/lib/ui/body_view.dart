import 'package:flutter/material.dart';

import '../theme.dart';

/// Texto da matéria na marcação simples do painel: `###`, `> `, `- `, **negrito**, *itálico* e [links](https://…).
class BodyView extends StatelessWidget {
  const BodyView({super.key, required this.body});

  final String body;

  @override
  Widget build(BuildContext context) {
    final text = Theme.of(context).textTheme;
    final blocks = body
        .split(RegExp(r'\n\s*\n'))
        .map((b) => b.trim())
        .where((b) => b.isNotEmpty);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        for (final block in blocks)
          Padding(
            padding: const EdgeInsets.only(bottom: 14),
            child: _block(block, text),
          ),
      ],
    );
  }

  Widget _block(String block, TextTheme text) {
    final base = text.bodyLarge?.copyWith(height: 1.5, fontSize: 18);
    if (block.startsWith('### ')) {
      return Text(
        block.substring(4),
        style: text.titleLarge?.copyWith(fontWeight: FontWeight.w700),
      );
    }
    if (block.startsWith('> ')) {
      return Container(
        padding: const EdgeInsets.only(left: 14),
        decoration: const BoxDecoration(
          border: Border(left: BorderSide(color: TiragemColors.ruby, width: 3)),
        ),
        child: Text.rich(
          inline(
            block.replaceAll(RegExp(r'^> ?', multiLine: true), ''),
            base?.copyWith(fontStyle: FontStyle.italic),
          ),
        ),
      );
    }
    if (block.startsWith('- ')) {
      return Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          for (final line in block.split('\n'))
            Padding(
              padding: const EdgeInsets.only(bottom: 4),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text('•  ', style: base),
                  Expanded(
                    child: Text.rich(
                      inline(line.replaceFirst(RegExp(r'^- '), ''), base),
                    ),
                  ),
                ],
              ),
            ),
        ],
      );
    }
    return Text.rich(inline(block, base));
  }
}

final _inline = RegExp(
  r'\*\*(.+?)\*\*|\*(.+?)\*|\[([^\]]+)\]\((https?://[^)\s]+)\)',
);

/// Converte a marcação em linha para trechos de texto estilizados.
TextSpan inline(String text, TextStyle? style) {
  final spans = <InlineSpan>[];
  var cursor = 0;
  for (final match in _inline.allMatches(text)) {
    if (match.start > cursor) {
      spans.add(TextSpan(text: text.substring(cursor, match.start)));
    }
    if (match[1] != null) {
      spans.add(
        TextSpan(
          text: match[1],
          style: const TextStyle(fontWeight: FontWeight.w700),
        ),
      );
    } else if (match[2] != null) {
      spans.add(
        TextSpan(
          text: match[2],
          style: const TextStyle(fontStyle: FontStyle.italic),
        ),
      );
    } else {
      spans.add(
        TextSpan(
          text: match[3],
          style: const TextStyle(
            decoration: TextDecoration.underline,
            color: TiragemColors.ruby,
          ),
        ),
      );
    }
    cursor = match.end;
  }
  if (cursor < text.length) spans.add(TextSpan(text: text.substring(cursor)));
  return TextSpan(style: style, children: spans);
}
