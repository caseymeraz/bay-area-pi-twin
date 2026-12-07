import {
  extractPageMessaging,
  validatePublicCrawlUrl,
} from '../../shared/engine/pageExtractor.js';

interface Env {
  ASSETS: {
    fetch(request: Request): Promise<Response>;
  };
}

const CORS_HEADERS: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type, x-llm-provider, x-llm-model, x-llm-api-key',
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...CORS_HEADERS,
    },
  });
}

function isBotChallengeHtml(html: string, status: number): boolean {
  const sample = html.slice(0, 6000).toLowerCase();
  if (status === 403 || status === 429 || status === 503) {
    if (
      sample.includes('just a moment') ||
      sample.includes('verify you are human') ||
      sample.includes('cf-chl') ||
      sample.includes('captcha') ||
      sample.includes('access denied')
    ) {
      return true;
    }
  }
  return (
    sample.includes('<title>just a moment...</title>') ||
    sample.includes('attention required! | cloudflare')
  );
}

async function readLimitedText(res: Response, maxBytes = 600_000): Promise<string> {
  if (!res.body) return (await res.text()).slice(0, maxBytes);
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let total = 0;
  let out = '';
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    out += decoder.decode(value, { stream: true });
    if (total >= maxBytes) {
      await reader.cancel().catch(() => {});
      break;
    }
  }
  out += decoder.decode();
  return out;
}

async function handleCrawlUrl(request: Request): Promise<Response> {
  let rawUrl = '';
  try {
    const body = (await request.json()) as { url?: string };
    rawUrl = String(body?.url ?? '');
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }

  let target: URL;
  try {
    target = validatePublicCrawlUrl(rawUrl);
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Invalid URL' },
      400
    );
  }

  try {
    const res = await fetch(target.toString(), {
      method: 'GET',
      redirect: 'follow',
      headers: {
        'User-Agent':
          'Mozilla/5.0 (compatible; BayTwinPI-Auditor/1.0; +https://bay-area-pi-twin.cmeraz.workers.dev)',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      signal: AbortSignal.timeout(12000),
    });

    const finalUrl = res.url || target.toString();
    validatePublicCrawlUrl(finalUrl);

    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    const html = await readLimitedText(res, 600_000);

    if (isBotChallengeHtml(html, res.status)) {
      return jsonResponse(
        {
          error:
            'This site returned a bot-protection / verification gate, so it cannot be crawled automatically. Copy & paste its headline and body text directly into the fields below.',
        },
        422
      );
    }

    if (!res.ok) {
      return jsonResponse(
        { error: `Target URL returned HTTP ${res.status}. Verify the URL is publicly accessible.` },
        502
      );
    }

    if (contentType && !contentType.includes('html') && !contentType.includes('text/plain')) {
      return jsonResponse(
        { error: `Unsupported content type (${contentType}). Provide a standard webpage URL.` },
        415
      );
    }

    const page = extractPageMessaging(html, target.toString(), finalUrl);
    if (!page.extractedHeadline && !page.extractedBody) {
      return jsonResponse(
        {
          error:
            'No readable marketing copy was found on this page (it may require client-side JavaScript rendering). Paste its copy directly below to judge it.',
        },
        422
      );
    }

    return jsonResponse({ page });
  } catch (err) {
    const msg =
      err instanceof Error && err.name === 'TimeoutError'
        ? 'Timed out waiting for the target website (12s limit).'
        : err instanceof Error
          ? err.message
          : 'Failed to fetch target URL.';
    return jsonResponse({ error: msg }, 502);
  }
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (request.method === 'OPTIONS' && url.pathname.startsWith('/api/')) {
      return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    if (url.pathname === '/api/health' && request.method === 'GET') {
      return jsonResponse({
        status: 'ok',
        service: 'baytwin-pi-cloudflare-worker',
        crawlEnabled: true,
        timestamp: new Date().toISOString(),
      });
    }

    if (url.pathname === '/api/crawl-url' && request.method === 'POST') {
      return handleCrawlUrl(request);
    }

    return env.ASSETS.fetch(request);
  },
};
