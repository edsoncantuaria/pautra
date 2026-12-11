import 'dart:async';

import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';

import '../config.dart';

enum PushPermission { granted, denied }

/// Alertas por editoria: cada editoria é um tópico do FCM (`<jornal>__<editoria>`), o mesmo que o painel usa para enviar.
abstract class PushService {
  bool get available;
  Future<PushPermission> requestPermission();
  Future<String?> token();
  Future<void> subscribe(String topic);
  Future<void> unsubscribe(String topic);
}

String topicOf(String newsroom, String section) => '${newsroom}__$section';

/// Sem Firebase configurado no build: a tela de alertas explica em vez de fingir.
class DisabledPushService implements PushService {
  const DisabledPushService();

  @override
  bool get available => false;

  @override
  Future<PushPermission> requestPermission() async => PushPermission.denied;

  @override
  Future<String?> token() async => null;

  @override
  Future<void> subscribe(String topic) async {}

  @override
  Future<void> unsubscribe(String topic) async {}
}

class FirebasePushService implements PushService {
  FirebasePushService._();

  static Future<PushService> start(FirebaseSettings? settings) async {
    if (settings == null) return const DisabledPushService();
    await Firebase.initializeApp(
      options: FirebaseOptions(
        apiKey: settings.apiKey,
        appId: settings.appId,
        messagingSenderId: settings.senderId,
        projectId: settings.projectId,
      ),
    );
    return FirebasePushService._();
  }

  final _messaging = FirebaseMessaging.instance;

  @override
  bool get available => true;

  @override
  Future<PushPermission> requestPermission() async {
    final result = await _messaging.requestPermission();
    final ok =
        result.authorizationStatus == AuthorizationStatus.authorized ||
        result.authorizationStatus == AuthorizationStatus.provisional;
    return ok ? PushPermission.granted : PushPermission.denied;
  }

  @override
  Future<String?> token() async {
    final registered = _messaging.onRegistered.first;
    await _messaging.register();
    try {
      return await registered.timeout(const Duration(seconds: 10));
    } on TimeoutException {
      return null;
    }
  }

  @override
  Future<void> subscribe(String topic) => _messaging.subscribeToTopic(topic);

  @override
  Future<void> unsubscribe(String topic) =>
      _messaging.unsubscribeFromTopic(topic);
}
