import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:tiragem_app/app.dart';
import 'package:tiragem_app/app_scope.dart';
import 'package:tiragem_app/config.dart';
import 'package:tiragem_app/data/local_store.dart';
import 'package:tiragem_app/data/models.dart';
import 'package:tiragem_app/data/portal_api.dart';
import 'package:tiragem_app/push/push_service.dart';

Article sample(
  String slug, {
  String title = '',
  String section = 'cidade',
  String body = 'Primeiro parágrafo.\n\n### Parte\n\n**Forte** e *leve*.',
}) => Article(
  id: slug.padRight(32, '0'),
  slug: slug,
  title: title.isEmpty ? 'Matéria $slug' : title,
  dek: 'Linha fina de $slug',
  body: body,
  readMin: 1,
  categoryName: section == 'cidade' ? 'Cidade' : 'Esporte',
  categorySlug: section,
  authorName: 'Helena Duarte',
  publishedAt: 1,
  photo: null,
);

/// Portal em memória: sem rede, com falhas ligáveis.
class FakeApi implements PortalApi {
  FakeApi({List<Article>? items})
    : items =
          items ??
          [
            sample('ponte'),
            sample('camara', section: 'esporte'),
            sample('feira'),
          ];

  final List<Article> items;
  bool offline = false;
  final List<Map<String, Object>> devices = [];

  void _check() {
    if (offline) throw const PortalException(0);
  }

  @override
  Future<Home> home() async {
    _check();
    return Home(
      name: 'Gazeta do Vale',
      tagline: 'Notícias do vale',
      lead: items.first,
      latest: items.skip(1).toList(),
      sections: const [
        Section(slug: 'cidade', name: 'Cidade'),
        Section(slug: 'esporte', name: 'Esporte'),
      ],
    );
  }

  @override
  Future<ArticlePage> articles({String? section, String? after}) async {
    _check();
    return ArticlePage(
      items: items.where((a) => a.categorySlug == section).toList(),
      next: null,
    );
  }

  @override
  Future<Article> article(String slug) async {
    _check();
    final found = items.where((a) => a.slug == slug);
    if (found.isEmpty) throw const PortalException(404);
    return found.first;
  }

  @override
  Future<List<Article>> search(String query) async {
    _check();
    return items
        .where((a) => a.title.toLowerCase().contains(query.toLowerCase()))
        .toList();
  }

  @override
  Future<void> registerDevice(String token, List<String> sections) async =>
      devices.add({'token': token, 'sections': sections});

  @override
  String resolve(String path) => 'http://portal.test$path';
}

class MemoryStore implements LocalStore {
  final Map<String, Article> cache = {};
  final List<String> saved = [];
  Set<String> alerts = {};

  @override
  List<Article> savedArticles() =>
      saved.map((s) => cache[s]).whereType<Article>().toList();

  @override
  Article? cachedArticle(String slug) => cache[slug];

  @override
  Future<void> cacheArticle(Article article) async =>
      cache[article.slug] = article;

  @override
  bool isSaved(String slug) => saved.contains(slug);

  @override
  Future<void> setSaved(Article article, {required bool saved}) async {
    this.saved.remove(article.slug);
    if (saved) {
      this.saved.insert(0, article.slug);
      cache[article.slug] = article;
    }
  }

  @override
  Set<String> alertSections() => alerts;

  @override
  Future<void> setAlertSections(Set<String> sections) async =>
      alerts = sections;
}

class FakePush implements PushService {
  FakePush({this.permission = PushPermission.granted});

  final PushPermission permission;
  final List<String> topics = [];

  @override
  bool get available => true;

  @override
  Future<PushPermission> requestPermission() async => permission;

  @override
  Future<String?> token() async =>
      'token-de-teste-com-mais-de-vinte-caracteres';

  @override
  Future<void> subscribe(String topic) async => topics.add(topic);

  @override
  Future<void> unsubscribe(String topic) async => topics.remove(topic);
}

Widget appWith({
  FakeApi? api,
  MemoryStore? store,
  PushService? push,
  Locale? locale,
}) {
  final services = AppServices(
    config: const AppConfig(
      apiBase: 'http://portal.test',
      newsroom: 'gazeta-do-vale',
    ),
    api: api ?? FakeApi(),
    store: store ?? MemoryStore(),
    push: push ?? FakePush(),
  );
  return AppScope(
    services: services,
    child: TiragemApp(locale: locale),
  );
}

Future<void> settle(WidgetTester tester) async {
  await tester.pump();
  await tester.pump(const Duration(milliseconds: 50));
  await tester.pump(const Duration(milliseconds: 400));
}
