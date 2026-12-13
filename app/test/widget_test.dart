import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:kronel_app/push/push_service.dart';

import 'fakes.dart';

void main() {
  testWidgets('capa mostra a manchete, as últimas e o tempo de leitura', (
    tester,
  ) async {
    await tester.pumpWidget(appWith(locale: const Locale('pt')));
    await settle(tester);
    expect(find.text('Gazeta do Vale'), findsOneWidget);
    expect(find.text('Matéria ponte'), findsOneWidget);
    expect(find.text('Matéria camara'), findsOneWidget);
    expect(find.text('1 min de leitura'), findsWidgets);
    expect(find.text('Capa'), findsOneWidget);
  });

  testWidgets('idioma padrão é inglês e há espanhol', (tester) async {
    await tester.pumpWidget(appWith(locale: const Locale('en')));
    await settle(tester);
    expect(find.text('Front page'), findsOneWidget);
    await tester.pumpWidget(appWith(locale: const Locale('es')));
    await settle(tester);
    expect(find.text('Portada'), findsOneWidget);
  });

  testWidgets('chip de editoria lista só as matérias dela', (tester) async {
    await tester.pumpWidget(appWith(locale: const Locale('pt')));
    await settle(tester);
    await tester.tap(find.text('Esporte'));
    await settle(tester);
    expect(find.text('Matéria camara'), findsOneWidget);
    expect(find.text('Matéria ponte'), findsNothing);
  });

  testWidgets('busca sem resultado mostra o estado vazio', (tester) async {
    await tester.pumpWidget(appWith(locale: const Locale('pt')));
    await settle(tester);
    await tester.enterText(find.byType(TextField), 'zzzz');
    await tester.pump(const Duration(milliseconds: 400));
    await settle(tester);
    expect(find.textContaining('Nenhuma matéria combina com'), findsOneWidget);
  });

  testWidgets(
    'sem internet na capa mostra o erro com botão de tentar de novo',
    (tester) async {
      final api = FakeApi()..offline = true;
      await tester.pumpWidget(appWith(api: api, locale: const Locale('pt')));
      await settle(tester);
      expect(find.text('Não foi possível carregar as notícias.'), findsOneWidget);
      api.offline = false;
      await tester.tap(find.text('Tentar de novo'));
      await settle(tester);
      expect(find.text('Matéria ponte'), findsOneWidget);
    },
  );

  testWidgets('abrir, salvar e achar a matéria na aba Salvas', (tester) async {
    final store = MemoryStore();
    await tester.pumpWidget(appWith(store: store, locale: const Locale('pt')));
    await settle(tester);
    await tester.tap(find.text('Matéria ponte'));
    await settle(tester);
    expect(find.text('Por Helena Duarte · 1 min de leitura'), findsOneWidget);
    expect(store.cachedArticle('ponte'), isNotNull);
    await tester.tap(find.byTooltip('Salvar'));
    await settle(tester);
    expect(store.isSaved('ponte'), isTrue);
    tester.state<NavigatorState>(find.byType(Navigator).first).pop();
    await tester.pumpAndSettle();
    await tester.tap(find.text('Salvas'));
    await settle(tester);
    expect(find.text('Matéria ponte'), findsOneWidget);
  });

  testWidgets('matéria aberta antes abre sem internet com o aviso', (
    tester,
  ) async {
    final api = FakeApi();
    final store = MemoryStore();
    await tester.pumpWidget(
      appWith(api: api, store: store, locale: const Locale('pt')),
    );
    await settle(tester);
    await tester.tap(find.text('Matéria feira'));
    await settle(tester);
    tester.state<NavigatorState>(find.byType(Navigator).first).pop();
    await tester.pumpAndSettle();
    api.offline = true;
    await tester.tap(find.text('Matéria feira'));
    await settle(tester);
    expect(
      find.text('Você está sem internet. Mostrando a cópia salva.'),
      findsOneWidget,
    );
    expect(find.textContaining('Primeiro parágrafo'), findsOneWidget);
  });

  testWidgets(
    'alertas: ligar uma editoria assina o tópico do jornal e registra o aparelho',
    (tester) async {
      final api = FakeApi();
      final push = FakePush();
      final store = MemoryStore();
      await tester.pumpWidget(
        appWith(api: api, push: push, store: store, locale: const Locale('pt')),
      );
      await settle(tester);
      await tester.tap(find.text('Alertas'));
      await settle(tester);
      await tester.tap(find.widgetWithText(SwitchListTile, 'Esporte'));
      await settle(tester);
      expect(push.topics, ['gazeta-do-vale__esporte']);
      expect(store.alertSections(), {'esporte'});
      expect(api.devices.single['sections'], ['esporte']);
    },
  );

  testWidgets('alertas: permissão negada explica e não assina nada', (
    tester,
  ) async {
    final push = FakePush(permission: PushPermission.denied);
    await tester.pumpWidget(appWith(push: push, locale: const Locale('pt')));
    await settle(tester);
    await tester.tap(find.text('Alertas'));
    await settle(tester);
    await tester.tap(find.widgetWithText(SwitchListTile, 'Cidade'));
    await settle(tester);
    expect(push.topics, isEmpty);
    expect(find.textContaining('bloqueadas'), findsOneWidget);
  });

  testWidgets('alertas sem Firebase no build avisa em vez de fingir', (
    tester,
  ) async {
    await tester.pumpWidget(
      appWith(push: const DisabledPushService(), locale: const Locale('pt')),
    );
    await settle(tester);
    await tester.tap(find.text('Alertas'));
    await settle(tester);
    expect(
      find.text('Os alertas não estão disponíveis nesta versão.'),
      findsOneWidget,
    );
  });
}
