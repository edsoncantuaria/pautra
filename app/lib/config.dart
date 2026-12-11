/// Configuração de build: tudo entra por `--dart-define`, nada fica no repositório.
class AppConfig {
  const AppConfig({
    required this.apiBase,
    required this.newsroom,
    this.firebase,
  });

  /// Endereço do portal, sem barra no fim (ex.: https://portal.exemplo.com.br).
  final String apiBase;

  /// Slug do jornal em `/j/<slug>`.
  final String newsroom;

  /// Opções do projeto Firebase; sem elas o app roda sem alertas.
  final FirebaseSettings? firebase;

  static AppConfig fromEnvironment() {
    const apiKey = String.fromEnvironment('FIREBASE_API_KEY');
    const appId = String.fromEnvironment('FIREBASE_APP_ID');
    const senderId = String.fromEnvironment('FIREBASE_SENDER_ID');
    const projectId = String.fromEnvironment('FIREBASE_PROJECT_ID');
    final hasFirebase =
        apiKey.isNotEmpty &&
        appId.isNotEmpty &&
        senderId.isNotEmpty &&
        projectId.isNotEmpty;
    return AppConfig(
      apiBase: const String.fromEnvironment(
        'API_BASE',
        defaultValue: 'http://10.0.2.2:4321',
      ),
      newsroom: const String.fromEnvironment(
        'NEWSROOM',
        defaultValue: 'gazeta-do-vale',
      ),
      firebase: hasFirebase
          ? const FirebaseSettings(
              apiKey: apiKey,
              appId: appId,
              senderId: senderId,
              projectId: projectId,
            )
          : null,
    );
  }
}

class FirebaseSettings {
  const FirebaseSettings({
    required this.apiKey,
    required this.appId,
    required this.senderId,
    required this.projectId,
  });

  final String apiKey;
  final String appId;
  final String senderId;
  final String projectId;
}
