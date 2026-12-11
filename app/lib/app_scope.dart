import 'package:flutter/widgets.dart';

import 'config.dart';
import 'data/local_store.dart';
import 'data/portal_api.dart';
import 'push/push_service.dart';

/// Serviços do app, entregues pela árvore de widgets (os testes trocam por doubles).
class AppServices {
  const AppServices({
    required this.config,
    required this.api,
    required this.store,
    required this.push,
  });

  final AppConfig config;
  final PortalApi api;
  final LocalStore store;
  final PushService push;
}

class AppScope extends InheritedWidget {
  const AppScope({super.key, required this.services, required super.child});

  final AppServices services;

  static AppServices of(BuildContext context) =>
      context.dependOnInheritedWidgetOfExactType<AppScope>()!.services;

  @override
  bool updateShouldNotify(AppScope oldWidget) => services != oldWidget.services;
}
