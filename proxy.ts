import { NextResponse, type NextRequest } from 'next/server';
/** A fresh content security policy for every page: only scripts we sent can run, and only /embed pages may sit inside another site. */
export function proxy(req: NextRequest) {
  const n = btoa(crypto.randomUUID());
  const dev = process.env.NODE_ENV === 'development';
  const embed = req.nextUrl.pathname.startsWith('/embed/');
  const csp = [
    `default-src 'self'`,
    `script-src 'self' 'nonce-${n}' 'strict-dynamic' 'wasm-unsafe-eval'${dev ? " 'unsafe-eval'" : ''}`,
    `style-src 'self' 'unsafe-inline'`,
    `img-src 'self' blob: data:`,
    `media-src 'self' blob:`,
    `worker-src 'self' blob:`,
    `connect-src 'self'${dev ? ' ws:' : ''}`,
    `font-src 'self'`,
    `object-src 'none'`,
    `base-uri 'none'`,
    `form-action 'self'`,
    `frame-ancestors ${embed ? '*' : "'none'"}`,
  ].join('; ');
  const h = new Headers(req.headers);
  h.set('x-nonce', n);
  h.set('content-security-policy', csp);
  const r = NextResponse.next({ request: { headers: h } });
  r.headers.set('content-security-policy', csp);
  return r;
}
export const config = { matcher: ['/((?!api/|_next/static|_next/image|favicon|icon).*)'] };
