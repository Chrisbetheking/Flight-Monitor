import type { Env, WatchInput } from './types';
import { collectPrices } from './collector';
import {
  createWatchItem,
  deleteWatchItem,
  getAlerts,
  getDashboard,
  getHistory,
  getLogs,
  getWatchItem,
  listWatchItems,
  updateWatchItem,
  validateWatchInput,
} from './db';
import { corsHeaders, json, parseJson, requireAuth } from './utils';

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    return handleRequest(request, env);
  },

  async scheduled(_event: ScheduledEvent, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(collectPrices(env, { source: 'cron' }));
  },
};

async function handleRequest(request: Request, env: Env): Promise<Response> {
  const url = new URL(request.url);
  const { pathname } = url;

  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders(env) });
  }

  try {
    if (pathname === '/api/health') {
      return json({ ok: true, data: { status: 'ok', provider: env.FLIGHT_PROVIDER || 'mock' } }, 200, env);
    }

    if (!pathname.startsWith('/api/')) {
      return json({ ok: false, error: 'Not found' }, 404, env);
    }

    const authError = requireAuth(request, env);
    if (authError) return authError;

    if (pathname === '/api/dashboard' && request.method === 'GET') {
      return json({ ok: true, data: await getDashboard(env) }, 200, env);
    }

    if (pathname === '/api/watchlist' && request.method === 'GET') {
      return json({ ok: true, data: await listWatchItems(env) }, 200, env);
    }

    if (pathname === '/api/watchlist' && request.method === 'POST') {
      const body = await parseJson<Partial<WatchInput>>(request);
      const input = validateWatchInput(body);
      const watch = await createWatchItem(env, input);
      return json({ ok: true, data: watch }, 201, env);
    }

    const watchMatch = pathname.match(/^\/api\/watchlist\/(\d+)$/);
    if (watchMatch && request.method === 'GET') {
      const id = Number(watchMatch[1]);
      const watch = await getWatchItem(env, id);
      if (!watch) return json({ ok: false, error: 'Watch item not found' }, 404, env);
      return json({ ok: true, data: watch }, 200, env);
    }

    if (watchMatch && request.method === 'PUT') {
      const id = Number(watchMatch[1]);
      const body = await parseJson<Partial<WatchInput>>(request);
      const input = validateWatchInput(body);
      const watch = await updateWatchItem(env, id, input);
      return json({ ok: true, data: watch }, 200, env);
    }

    if (watchMatch && request.method === 'DELETE') {
      const id = Number(watchMatch[1]);
      await deleteWatchItem(env, id);
      return json({ ok: true, data: { deleted: true } }, 200, env);
    }

    const collectOneMatch = pathname.match(/^\/api\/watchlist\/(\d+)\/collect$/);
    if (collectOneMatch && request.method === 'POST') {
      const id = Number(collectOneMatch[1]);
      const result = await collectPrices(env, { watchId: id, source: 'manual' });
      return json({ ok: true, data: result }, 200, env);
    }

    if (pathname === '/api/collect' && request.method === 'POST') {
      const result = await collectPrices(env, { source: 'manual' });
      return json({ ok: true, data: result }, 200, env);
    }

    if (pathname === '/api/history' && request.method === 'GET') {
      const watchId = url.searchParams.get('watchId') ? Number(url.searchParams.get('watchId')) : undefined;
      const limit = url.searchParams.get('limit') ? Number(url.searchParams.get('limit')) : 300;
      return json({ ok: true, data: await getHistory(env, watchId, limit) }, 200, env);
    }

    if (pathname === '/api/logs' && request.method === 'GET') {
      const limit = url.searchParams.get('limit') ? Number(url.searchParams.get('limit')) : 100;
      return json({ ok: true, data: await getLogs(env, limit) }, 200, env);
    }

    if (pathname === '/api/alerts' && request.method === 'GET') {
      const limit = url.searchParams.get('limit') ? Number(url.searchParams.get('limit')) : 100;
      return json({ ok: true, data: await getAlerts(env, limit) }, 200, env);
    }

    return json({ ok: false, error: 'Not found' }, 404, env);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return json({ ok: false, error: message }, 500, env);
  }
}
