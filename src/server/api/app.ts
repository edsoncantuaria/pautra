import { Hono } from 'hono';
import { type AppEnv, type Deps } from './context';
import { errorBody, sameOrigin } from './middleware';
import { articleRoutes } from './routes/articles';
import { authRoutes } from './routes/auth';
import { mediaRoutes } from './routes/media';
import { meRoutes } from './routes/me';
import { newsroomRoutes } from './routes/newsroom';
import { publicRoutes } from './routes/public';

/** API JSON do painel, do portal e do app. As dependências externas entram por `deps` (dublês nos testes). */
export function createApi(deps: Deps): Hono<AppEnv> {
  const app = new Hono<AppEnv>().basePath('/api');
  app.use('*', async (c, next) => {
    c.set('deps', deps);
    await next();
  });
  app.use('*', sameOrigin);
  app.route('/auth', authRoutes);
  app.route('/articles', articleRoutes);
  app.route('/newsroom', newsroomRoutes);
  app.route('/media', mediaRoutes);
  app.route('/public', publicRoutes);
  app.route('/', meRoutes);
  app.onError((error, c) => {
    const { status, json } = errorBody(error);
    if (status === 500) console.error(error);
    return c.json(json as Record<string, unknown>, status as 400);
  });
  app.notFound((c) => c.json({ error: { code: 'not_found', message: 'Endereço não encontrado.' } }, 404));
  return app;
}
