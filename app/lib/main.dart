import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';

import 'app.dart';
import 'app_scope.dart';
import 'config.dart';
import 'data/local_store.dart';
import 'data/portal_api.dart';
import 'push/push_service.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  final config = AppConfig.fromEnvironment();
  final prefs = await SharedPreferences.getInstance();
  final push = await FirebasePushService.start(config.firebase);
  runApp(
    AppScope(
      services: AppServices(
        config: config,
        api: HttpPortalApi(base: config.apiBase, newsroom: config.newsroom),
        store: PrefsStore(prefs),
        push: push,
      ),
      child: const TiragemApp(),
    ),
  );
}
