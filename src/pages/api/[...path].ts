import type { APIRoute } from 'astro';
import { createApi } from '../../server/api/app';
import { productionDeps } from '../../server/runtime';

export const prerender = false;

const api = createApi(productionDeps);

export const ALL: APIRoute = ({ request, locals }) => {
  const { env, ctx } = locals.runtime;
  return api.fetch(request, env, ctx);
};
