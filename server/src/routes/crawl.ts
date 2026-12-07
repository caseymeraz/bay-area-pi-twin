import { Router } from 'express';
import {
  extractPageMessaging,
  validatePublicCrawlUrl,
} from '../../../shared/engine/pageExtractor.js';

export const crawlRouter = Router();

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

crawlRouter.post('/crawl-url', async (req, res) => {
  const rawUrl = String((req.body as { url?: string } | undefined)?.url ?? '');

  let target: URL;
  try {
    target = validatePublicCrawlUrl(rawUrl);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid URL' });
    return;
  }

  try {
    const upstream = await fetch(target.toString(), {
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

    const finalUrl = upstream.url || target.toString();
    validatePublicCrawlUrl(finalUrl);

    const contentType = (upstream.headers.get('content-type') || '').toLowerCase();
    const html = (await upstream.text()).slice(0, 600_000);

    if (isBotChallengeHtml(html, upstream.status)) {
      res.status(422).json({
        error:
          'This site returned a bot-protection / verification gate, so it cannot be crawled automatically. Copy & paste its headline and body text directly into the fields below.',
      });
      return;
    }

    if (!upstream.ok) {
      res.status(502).json({
        error: `Target URL returned HTTP ${upstream.status}. Verify the URL is publicly accessible.`,
      });
      return;
    }

    if (contentType && !contentType.includes('html') && !contentType.includes('text/plain')) {
      res.status(415).json({
        error: `Unsupported content type (${contentType}). Provide a standard webpage URL.`,
      });
      return;
    }

    const page = extractPageMessaging(html, target.toString(), finalUrl);
    if (!page.extractedHeadline && !page.extractedBody) {
      res.status(422).json({
        error:
          'No readable marketing copy was found on this page (it may require client-side JavaScript rendering). Paste its copy directly below to judge it.',
      });
      return;
    }

    res.json({ page });
  } catch (err) {
    res.status(502).json({
      error:
        err instanceof Error && err.name === 'TimeoutError'
          ? 'Timed out waiting for the target website (12s limit).'
          : err instanceof Error
            ? err.message
            : 'Failed to fetch target URL.',
    });
  }
});
