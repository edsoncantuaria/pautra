import 'package:flutter/material.dart';

import '../app_scope.dart';
import '../data/models.dart';
import '../l10n/app_localizations.dart';
import 'article_tile.dart';
import 'search_field.dart';
import 'states.dart';

/// Matérias salvas no aparelho: abrem sem internet porque o texto fica guardado.
class SavedScreen extends StatefulWidget {
  const SavedScreen({super.key});

  @override
  State<SavedScreen> createState() => _SavedScreenState();
}

class _SavedScreenState extends State<SavedScreen> {
  String _query = '';

  String _fold(String s) => s.toLowerCase();

  @override
  Widget build(BuildContext context) {
    final t = AppLocalizations.of(context);
    final all = AppScope.of(context).store.savedArticles();
    final shown = all
        .where(
          (Article a) =>
              _query.isEmpty ||
              _fold('${a.title} ${a.dek}').contains(_fold(_query)),
        )
        .toList();
    Widget body;
    if (all.isEmpty) {
      body = CenteredMessage(title: t.savedEmpty, hint: t.savedEmptyHint);
    } else if (shown.isEmpty) {
      body = CenteredMessage(title: t.searchEmpty(_query), hint: '');
    } else {
      body = ListView(
        children: [
          for (final a in shown) ...[ArticleTile(article: a), const Divider()],
        ],
      );
    }
    return Scaffold(
      appBar: AppBar(title: Text(t.tabSaved)),
      body: Column(
        children: [
          if (all.isNotEmpty)
            Padding(
              padding: const EdgeInsets.all(16),
              child: SearchField(
                hint: t.savedSearchHint,
                onChanged: (v) => setState(() => _query = v.trim()),
              ),
            ),
          Expanded(child: body),
        ],
      ),
    );
  }
}
