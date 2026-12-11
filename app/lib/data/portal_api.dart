import 'dart:convert';

import 'package:http/http.dart' as http;

import 'models.dart';

class PortalException implements Exception {
  const PortalException(this.status);

  /// 0 quando nem chegou ao servidor (sem internet).
  final int status;

  bool get notFound => status == 404;
}

/// Leitura da API pública do portal. Os testes trocam por uma implementação em memória.
abstract class PortalApi {
  Future<Home> home();
  Future<ArticlePage> articles({String? section, String? after});
  Future<Article> article(String slug);
  Future<List<Article>> search(String query);
  Future<void> registerDevice(String token, List<String> sections);

  /// Endereço absoluto de uma foto (`/media/…`).
  String resolve(String path);
}

class HttpPortalApi implements PortalApi {
  HttpPortalApi({
    required this._base,
    required this.newsroom,
    http.Client? client,
  }) : _client = client ?? http.Client();

  final String _base;
  final String newsroom;
  final http.Client _client;

  Uri _uri(String path, [Map<String, String>? query]) =>
      Uri.parse('$_base/api/public/$newsroom$path')
          .replace(queryParameters: query);

  Future<Map<String, dynamic>> _get(
    String path, [
    Map<String, String>? query,
  ]) async {
    final http.Response response;
    try {
      response = await _client.get(
        _uri(path, query),
        headers: const {'accept': 'application/json'},
      );
    } on Exception {
      throw const PortalException(0);
    }
    if (response.statusCode != 200) throw PortalException(response.statusCode);
    return jsonDecode(utf8.decode(response.bodyBytes)) as Map<String, dynamic>;
  }

  @override
  Future<Home> home() async => Home.fromJson(await _get('/home'));

  @override
  Future<ArticlePage> articles({String? section, String? after}) async =>
      ArticlePage.fromJson(
        await _get('/articles', {'category': ?section, 'after': ?after}),
      );

  @override
  Future<Article> article(String slug) async =>
      Article.fromJson(await _get('/articles/${Uri.encodeComponent(slug)}'));

  @override
  Future<List<Article>> search(String query) async {
    final json = await _get('/search', {'q': query});
    return (json['items'] as List<dynamic>)
        .map((e) => Article.fromJson(e as Map<String, dynamic>))
        .toList();
  }

  @override
  Future<void> registerDevice(String token, List<String> sections) async {
    final http.Response response;
    try {
      response = await _client.put(
        _uri('/devices'),
        headers: const {'content-type': 'application/json'},
        body: jsonEncode({'token': token, 'categories': sections}),
      );
    } on Exception {
      throw const PortalException(0);
    }
    if (response.statusCode != 200) throw PortalException(response.statusCode);
  }

  @override
  String resolve(String path) => path.startsWith('http') ? path : '$_base$path';
}
