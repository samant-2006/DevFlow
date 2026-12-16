import { NextRequest, NextResponse } from 'next/server';

const HOP_BY_HOP_HEADERS = new Set([
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
  'host',
  'content-length',
]);

const RESPONSE_STRIP_HEADERS = new Set([...HOP_BY_HOP_HEADERS, 'content-encoding']);

export function resolveUpstreamOrigin(): string {
  const internalUrl = process.env.API_INTERNAL_URL?.trim();
  if (internalUrl) {
    return internalUrl.replace(/\/api\/v1\/?$/i, '').replace(/\/+$/, '');
  }

  const publicUrl = process.env.NEXT_PUBLIC_API_URL?.trim();
  if (publicUrl && /^https?:\/\//i.test(publicUrl)) {
    return publicUrl.replace(/\/api\/v1\/?$/i, '').replace(/\/+$/, '');
  }

  return 'http://localhost:4000';
}

function buildUpstreamUrl(upstreamOrigin: string, pathSegments: string[], search: string): URL {
  for (const segment of pathSegments) {
    if (!segment || segment === '.' || segment === '..' || segment.includes('\\')) {
      throw new Error('Invalid API proxy path segment');
    }
  }

  const encodedPath = pathSegments.map((s) => encodeURIComponent(s)).join('/');
  const target = new URL(`/api/v1/${encodedPath}${search}`, upstreamOrigin);

  const expectedOrigin = new URL(upstreamOrigin).origin;
  if (target.origin !== expectedOrigin) {
    throw new Error('Upstream origin mismatch');
  }

  return target;
}

export async function proxyApiRequest(
  req: NextRequest,
  pathSegments: string[],
): Promise<NextResponse> {
  let targetUrl: URL;
  try {
    const upstreamOrigin = resolveUpstreamOrigin();
    targetUrl = buildUpstreamUrl(upstreamOrigin, pathSegments, req.nextUrl.search);
  } catch {
    return NextResponse.json(
      {
        success: false,
        error: { code: 'BAD_REQUEST', message: 'Invalid API proxy path' },
      },
      { status: 400 },
    );
  }

  const forwardHeaders = new Headers();
  req.headers.forEach((value, key) => {
    const lower = key.toLowerCase();
    if (!HOP_BY_HOP_HEADERS.has(lower) && lower !== 'accept-encoding') {
      forwardHeaders.set(key, value);
    }
  });

  // Preserve client IP chain for backend rate limiting
  const existingForwardedFor = req.headers.get('x-forwarded-for');
  if (existingForwardedFor) {
    forwardHeaders.set('x-forwarded-for', existingForwardedFor);
  }

  const hasBody = req.method !== 'GET' && req.method !== 'HEAD';
  const bodyBuffer = hasBody ? await req.arrayBuffer() : undefined;

  let upstreamRes: Response;
  try {
    upstreamRes = await fetch(targetUrl.toString(), {
      method: req.method,
      headers: forwardHeaders,
      body: bodyBuffer && bodyBuffer.byteLength > 0 ? bodyBuffer : undefined,
      redirect: 'manual',
      cache: 'no-store',
    });
  } catch {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: 'UPSTREAM_UNAVAILABLE',
          message: 'Unable to reach DevFlow API service',
        },
      },
      { status: 502 },
    );
  }

  const responseHeaders = new Headers();
  upstreamRes.headers.forEach((value, key) => {
    const lower = key.toLowerCase();
    if (lower !== 'set-cookie' && !RESPONSE_STRIP_HEADERS.has(lower)) {
      responseHeaders.set(key, value);
    }
  });

  // Preserve all Set-Cookie headers intact for same-origin HttpOnly cookie sessions
  const setCookies =
    typeof upstreamRes.headers.getSetCookie === 'function'
      ? upstreamRes.headers.getSetCookie()
      : [];
  for (const cookie of setCookies) {
    responseHeaders.append('set-cookie', cookie);
  }

  const responseBody =
    upstreamRes.status === 204 || upstreamRes.status === 304
      ? null
      : await upstreamRes.arrayBuffer();

  return new NextResponse(responseBody, {
    status: upstreamRes.status,
    headers: responseHeaders,
  });
}
