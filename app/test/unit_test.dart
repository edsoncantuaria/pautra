import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:tiragem_app/data/local_store.dart';
import 'package:tiragem_app/data/models.dart';
import 'package:tiragem_app/data/reading.dart';
import 'package:tiragem_app/push/push_service.dart';
import 'package:tiragem_app/ui/body_view.dart';

import 'fakes.dart';

void main() {
  test('tempo de leitura: palavras ÷ 200, mínimo 1, sem contar a marcação', () {
    expect(
      wordsOf('### Título\n\n> citação **forte** com [link](https://a.b)'),
      5,
    );
    expect(readMinutes(0), 1);
    expect(readMinutes(200), 1);
    expect(readMinutes(201), 2);
    expect(readMinutes(450), 3);
  });

  test('tópico de push é o mesmo que o painel usa', () {
    expect(topicOf('gazeta-do-vale', 'cidade'), 'gazeta-do-vale__cidade');
  });

  test('capa: manchete do espelho vira destaque e sai da lista de últimas', () {
    final json = {
      'newsroom': {'name': 'Gazeta', 'tagline': ''},
      'slots': {'manchete': sample('a').toJson()},
      'latest': [sample('a').toJson(), sample('b').toJson()],
      'categories': [],
    };
    final home = Home.fromJson(json);
    expect(home.lead?.slug, 'a');
    expect(home.latest.map((e) => e.slug), ['b']);
  });

  test('marcação em linha: negrito, itálico e link', () {
    final span = inline('um **forte** e *leve* e [link](https://a.org)', null);
    final parts = span.children!
        .whereType<TextSpan>()
        .map((s) => s.text)
        .toList();
    expect(parts, ['um ', 'forte', ' e ', 'leve', ' e ', 'link']);
  });

  test(
    'salvas guardam o texto para ler offline e a cópia respeita o limite',
    () async {
      SharedPreferences.setMockInitialValues({});
      final store = PrefsStore(await SharedPreferences.getInstance());
      final salvo = sample('salvo');
      await store.setSaved(salvo, saved: true);
      for (var i = 0; i < 45; i++) {
        await store.cacheArticle(sample('m$i'));
      }
      expect(store.isSaved('salvo'), isTrue);
      expect(store.savedArticles().single.body, contains('Primeiro parágrafo'));
      expect(store.cachedArticle('m0'), isNull);
      expect(store.cachedArticle('m44'), isNotNull);
      await store.setSaved(salvo, saved: false);
      expect(store.savedArticles(), isEmpty);
    },
  );

  test('editorias dos alertas persistem', () async {
    SharedPreferences.setMockInitialValues({});
    final store = PrefsStore(await SharedPreferences.getInstance());
    await store.setAlertSections({'esporte', 'cidade'});
    expect(store.alertSections(), {'cidade', 'esporte'});
  });
}
