import 'dart:convert';

import 'package:shared_preferences/shared_preferences.dart';

import 'models.dart';

/// Tudo que fica no aparelho: salvas (com o texto para ler offline), cópia das matérias abertas e editorias dos alertas.
abstract class LocalStore {
  List<Article> savedArticles();
  Article? cachedArticle(String slug);
  Future<void> cacheArticle(Article article);
  bool isSaved(String slug);
  Future<void> setSaved(Article article, {required bool saved});
  Set<String> alertSections();
  Future<void> setAlertSections(Set<String> sections);
}

class PrefsStore implements LocalStore {
  PrefsStore(this._prefs);

  static const _savedKey = 'saved';
  static const _cachePrefix = 'article:';
  static const _alertsKey = 'alerts';
  static const _cacheLimit = 40;
  static const _cacheIndexKey = 'cache_index';

  final SharedPreferences _prefs;

  List<String> _list(String key) => _prefs.getStringList(key) ?? <String>[];

  @override
  List<Article> savedArticles() =>
      _list(_savedKey).map(cachedArticle).whereType<Article>().toList();

  @override
  Article? cachedArticle(String slug) {
    final raw = _prefs.getString('$_cachePrefix$slug');
    if (raw == null) return null;
    return Article.fromJson(jsonDecode(raw) as Map<String, dynamic>);
  }

  /// Guarda o texto completo. Fora das salvas, mantém só as 40 abertas mais recentes.
  @override
  Future<void> cacheArticle(Article article) async {
    await _prefs.setString(
      '$_cachePrefix${article.slug}',
      jsonEncode(article.toJson()),
    );
    final index = _list(_cacheIndexKey)..remove(article.slug);
    index.insert(0, article.slug);
    final saved = _list(_savedKey);
    while (index.length > _cacheLimit) {
      final oldest = index.lastWhere(
        (s) => !saved.contains(s),
        orElse: () => '',
      );
      if (oldest.isEmpty) break;
      index.remove(oldest);
      await _prefs.remove('$_cachePrefix$oldest');
    }
    await _prefs.setStringList(_cacheIndexKey, index);
  }

  @override
  bool isSaved(String slug) => _list(_savedKey).contains(slug);

  @override
  Future<void> setSaved(Article article, {required bool saved}) async {
    final list = _list(_savedKey)..remove(article.slug);
    if (saved) {
      list.insert(0, article.slug);
      if (article.body != null) await cacheArticle(article);
    }
    await _prefs.setStringList(_savedKey, list);
  }

  @override
  Set<String> alertSections() => _list(_alertsKey).toSet();

  @override
  Future<void> setAlertSections(Set<String> sections) =>
      _prefs.setStringList(_alertsKey, sections.toList()..sort());
}
