import 'server-only';
import { Fail } from './access';
import { awake } from './db';
import type { Handler, Routes } from './http';
import { accounts } from './routes/accounts';
import { links } from './routes/links';
import { requests } from './routes/requests';
import { uploads } from './routes/uploads';
import { videos } from './routes/videos';
import { watch } from './routes/watch';
import { workspaces } from './routes/workspaces';

type Route = { method: string; pattern: RegExp; handler: Handler };
const all: Routes = { ...accounts, ...workspaces, ...requests, ...uploads, ...videos, ...links, ...watch };
const routes: Route[] = Object.entries(all).map(([key, handler]) => {
  const [method, path] = key.split(' ');
  return { method, pattern: new RegExp(`^${path.replace(/:(\w+)/g, '(?<$1>[^/]+)')}$`), handler };
});
const NO_STORE = { 'cache-control': 'no-store' };

/** A page on another site must not be able to act as you. */
function sameSite(req: Request) {
  const origin = req.headers.get('origin');
  const host = req.headers.get('x-forwarded-host') || req.headers.get('host');
  if (!origin || !URL.canParse(origin) || new URL(origin).host !== host) throw new Fail(403, 'Request came from another site');
}

async function answer(req: Request, path: string): Promise<Response> {
  if (req.method !== 'GET') sameSite(req);
  const matching = routes.filter(r => r.pattern.test(path));
  const route = matching.find(r => r.method === req.method);
  if (!route) throw new Fail(matching.length ? 405 : 404, 'Not found');
  await awake();
  const params = { ...route.pattern.exec(path)?.groups };
  const out = await route.handler({ req, url: new URL(req.url), params });
  return out instanceof Response ? out : Response.json(out ?? { ok: true }, { headers: NO_STORE });
}

/** Every API request comes through here, so every error leaves as a readable sentence and nothing internal leaks. */
export async function handle(req: Request, segments: string[]) {
  const path = segments.join('/');
  try {
    return await answer(req, path);
  } catch (e) {
    if (e instanceof Fail) return Response.json({ error: e.message }, { status: e.status, headers: NO_STORE });
    const safePath = path.replace(/^(s|r|join)\/[^/]+/, '$1/…'); // link tokens stay out of the logs
    console.error(req.method, safePath, e);
    return Response.json({ error: 'Something went wrong on our side. Please try again.' }, { status: 500, headers: NO_STORE });
  }
}
