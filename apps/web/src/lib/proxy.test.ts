import { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { proxyApiRequest, resolveUpstreamOrigin } from './proxy';

describe('Same-origin Next.js API proxy', () => {
  const originalEnv = process.env;
  const originalFetch = global.fetch;

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.API_INTERNAL_URL;
    delete process.env.NEXT_PUBLIC_API_URL;
  });

  afterEach(() => {
    process.env = originalEnv;
    global.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  it('resolves upstream API origin cleanly and strips trailing /api/v1', () => {
    expect(resolveUpstreamOrigin()).toBe('http://localhost:4000');

    process.env.NEXT_PUBLIC_API_URL = 'https://devflow-api-vz3g.onrender.com/api/v1/';
    expect(resolveUpstreamOrigin()).toBe('https://devflow-api-vz3g.onrender.com');

    process.env.API_INTERNAL_URL = 'https://devflow-api-vz3g.onrender.com/api/v1';
    expect(resolveUpstreamOrigin()).toBe('https://devflow-api-vz3g.onrender.com');
  });

  it('forwards cookies, Origin, Referer, query params, and preserves Set-Cookie headers', async () => {
    process.env.API_INTERNAL_URL = 'https://devflow-api-vz3g.onrender.com';

    const mockFetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ success: true, data: { user: { id: 'u1' } } }), {
        status: 200,
        headers: {
          'content-type': 'application/json',
          'content-encoding': 'gzip',
          'set-cookie': 'devflow_token=abc.def.ghi; Path=/; HttpOnly; Secure; SameSite=Lax',
        },
      }),
    );
    global.fetch = mockFetch as unknown as typeof fetch;

    const req = new NextRequest(
      'https://devflow-g1ib.onrender.com/api/v1/auth/login?next=%2Fdashboard',
      {
        method: 'POST',
        headers: {
          host: 'devflow-g1ib.onrender.com',
          origin: 'https://devflow-g1ib.onrender.com',
          referer: 'https://devflow-g1ib.onrender.com/login',
          cookie: 'devflow_token=old',
          'content-type': 'application/json',
        },
        body: JSON.stringify({ email: 'alex@devflow.demo', password: 'Password123' }),
      },
    );

    const res = await proxyApiRequest(req, ['auth', 'login']);

    expect(res.status).toBe(200);
    expect(mockFetch).toHaveBeenCalledTimes(1);

    const [calledUrl, calledInit] = mockFetch.mock.calls[0] as [string, RequestInit];
    expect(calledUrl).toBe(
      'https://devflow-api-vz3g.onrender.com/api/v1/auth/login?next=%2Fdashboard',
    );

    const forwardedHeaders = calledInit.headers as Headers;
    expect(forwardedHeaders.get('origin')).toBe('https://devflow-g1ib.onrender.com');
    expect(forwardedHeaders.get('referer')).toBe('https://devflow-g1ib.onrender.com/login');
    expect(forwardedHeaders.get('cookie')).toBe('devflow_token=old');
    expect(forwardedHeaders.has('host')).toBe(false);

    expect(res.headers.get('set-cookie')).toContain('devflow_token=abc.def.ghi');
    expect(res.headers.get('set-cookie')).toContain('HttpOnly');
    expect(res.headers.get('set-cookie')).toContain('Secure');
    expect(res.headers.get('set-cookie')).toContain('SameSite=Lax');
    expect(res.headers.has('content-encoding')).toBe(false);
  });

  it('rejects path traversal segments with 400 and handles unreachable upstream with 502', async () => {
    const badReq = new NextRequest('https://devflow-g1ib.onrender.com/api/v1/..', {
      method: 'GET',
    });
    const badRes = await proxyApiRequest(badReq, ['..', 'etc']);
    expect(badRes.status).toBe(400);

    process.env.API_INTERNAL_URL = 'https://devflow-api-vz3g.onrender.com';
    global.fetch = vi.fn().mockRejectedValue(new Error('ECONNREFUSED')) as unknown as typeof fetch;

    const req = new NextRequest('https://devflow-g1ib.onrender.com/api/v1/health', {
      method: 'GET',
    });
    const res = await proxyApiRequest(req, ['health']);
    expect(res.status).toBe(502);
    const body = await res.json();
    expect(body.error.code).toBe('UPSTREAM_UNAVAILABLE');
  });
});
