import type { CrawledPageResult, CrawledPageSignals } from '../types.js';

const PRIVATE_HOST_PATTERNS = [
  /^localhost$/i,
  /\.local$/i,
  /\.internal$/i,
  /^127\./,
  /^10\./,
  /^0\./,
  /^169\.254\./,
  /^192\.168\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^\[?::1\]?$/,
  /^\[?fc/i,
  /^\[?fd/i,
  /^\[?fe80/i,
];

export function validatePublicCrawlUrl(rawInput: string): URL {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    throw new Error('Enter a webpage URL to crawl.');
  }
  const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

  let parsed: URL;
  try {
    parsed = new URL(normalized);
  } catch {
    throw new Error('That does not look like a valid URL (example: https://examplelaw.com/oakland-car-accident).');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Only http:// and https:// URLs can be crawled.');
  }

  const host = parsed.hostname.toLowerCase();
  if (!host.includes('.') || PRIVATE_HOST_PATTERNS.some((re) => re.test(host))) {
    throw new Error('Private, loopback, or local network addresses cannot be crawled.');
  }

  return parsed;
}

function decodeHtmlEntities(input: string): string {
  return input
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;|&rsquo;|&lsquo;/gi, "'")
    .replace(/&ldquo;|&rdquo;/gi, '"')
    .replace(/&mdash;/gi, '—')
    .replace(/&ndash;/gi, '–')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&#x([0-9a-f]+);/gi, (_m, hex) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    })
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : '';
    });
}

function stripTags(html: string): string {
  return decodeHtmlEntities(html.replace(/<[^>]+>/g, ' '))
    .replace(/\s+/g, ' ')
    .trim();
}

function extractMetaContent(html: string, nameOrProp: string): string {
  const escaped = nameOrProp.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const patterns = [
    new RegExp(
      `<meta[^>]+(?:name|property)=["']${escaped}["'][^>]+content=["']([^"']+)["'][^>]*>`,
      'i'
    ),
    new RegExp(
      `<meta[^>]+content=["']([^"']+)["'][^>]+(?:name|property)=["']${escaped}["'][^>]*>`,
      'i'
    ),
  ];
  for (const re of patterns) {
    const match = html.match(re);
    if (match?.[1]) return stripTags(match[1]);
  }
  return '';
}

function extractTagTexts(html: string, tag: string, minLen = 4, maxItems = 12): string[] {
  const re = new RegExp(`<${tag}\\b[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'gi');
  const results: string[] = [];
  const seen = new Set<string>();
  let match: RegExpExecArray | null;
  while ((match = re.exec(html)) !== null) {
    const text = stripTags(match[1]);
    if (text.length < minLen) continue;
    const key = text.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    results.push(text);
    if (results.length >= maxItems) break;
  }
  return results;
}

function detectPageSignals(fullHtml: string, fullText: string): CrawledPageSignals {
  const lower = fullText.toLowerCase();

  const cityChecks: [string, RegExp][] = [
    ['Oakland', /\boakland\b/i],
    ['San Jose', /\bsan jose\b/i],
    ['San Francisco', /\bsan francisco\b/i],
    ['East Bay', /\beast bay\b|\balameda\b|\bberkeley\b|\bfremont\b/i],
    ['South Bay', /\bsouth bay\b|\bsanta clara\b|\bsilicon valley\b/i],
  ];
  const detectedCities = cityChecks.filter(([, re]) => re.test(fullText)).map(([name]) => name);

  const phoneMatches = Array.from(
    new Set(
      (fullText.match(/(?:\+?1[-.\s]?)?\(?(?:415|510|408|650|669|628|925|341|800|888|877|866)\)?[-.\s]?\d{3}[-.\s]?\d{4}/g) ?? [])
        .map((p) => p.trim())
    )
  ).slice(0, 4);

  const hasBayAreaCode = /\b(?:415|510|408|650|669|628|925|341)\b/.test(phoneMatches.join(' ') + ' ' + fullText);
  const hasClickToCall = /href=["']tel:/i.test(fullHtml) || phoneMatches.length > 0;

  const langChecks: [string, RegExp][] = [
    ['Spanish', /\bespañol\b|\bspanish\b|\bhablamos español\b|\babogados?\b/i],
    ['Cantonese/Mandarin', /\bcantonese\b|\bmandarin\b|\bchinese\b|中文|廣東話|普通话/i],
    ['Vietnamese', /\bvietnamese\b|tiếng việt/i],
    ['Tagalog', /\btagalog\b|\bfilipino\b/i],
  ];
  const detectedLanguages = langChecks.filter(([, re]) => re.test(fullHtml)).map(([name]) => name);

  const hasFeeTransparency =
    /33\.?3?%|contingency|no fee unless|don't pay unless|zero upfront|\$0 upfront|no upfront/i.test(lower);
  const hasReviewsOrSocialProof =
    /google review|client review|testimonial|5\.0|4\.9|stars?|super lawyers|verdict|million recovered|results/i.test(
      lower
    );
  const hasMedicalLienInfo =
    /kaiser|medi-cal|medical lien|subrogation|hospital bill|letter of protection|medical bills/i.test(lower);
  const hasRideshareOr2026LawInfo =
    /sb 371|sb 1107|30\/60\/15|prop 213|uber|lyft|waymo|rideshare|911\.2|6-month|six-month/i.test(lower);

  const wordCount = fullText.split(/\s+/).filter(Boolean).length;

  return {
    hasLocalBayAreaAddressOrAreaCode: detectedCities.length > 0 || hasBayAreaCode,
    detectedCities,
    hasMultilingualSupport: detectedLanguages.length > 0,
    detectedLanguages,
    hasFeeTransparency,
    hasReviewsOrSocialProof,
    hasClickToCall,
    detectedPhones: phoneMatches,
    hasMedicalLienInfo,
    hasRideshareOr2026LawInfo,
    wordCount,
  };
}

export function extractPageMessaging(
  html: string,
  requestedUrl: string,
  finalUrl = requestedUrl
): CrawledPageResult {
  const withoutScripts = html
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<svg\b[^>]*>[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<iframe\b[^>]*>[\s\S]*?<\/iframe>/gi, ' ');

  const title =
    extractTagTexts(withoutScripts, 'title', 2, 1)[0] ||
    extractMetaContent(withoutScripts, 'og:title') ||
    '';

  const metaDescription =
    extractMetaContent(withoutScripts, 'description') ||
    extractMetaContent(withoutScripts, 'og:description') ||
    '';

  // Prefer <main> or <article> for body copy; remove header/nav/footer chrome for cleaner messaging
  const mainMatch =
    withoutScripts.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i) ||
    withoutScripts.match(/<article\b[^>]*>([\s\S]*?)<\/article>/i);

  const contentRegion = (mainMatch?.[1] ?? withoutScripts)
    .replace(/<nav\b[^>]*>[\s\S]*?<\/nav>/gi, ' ')
    .replace(/<footer\b[^>]*>[\s\S]*?<\/footer>/gi, ' ');

  const h1List = extractTagTexts(contentRegion, 'h1', 4, 3);
  const fallbackH1 = extractTagTexts(withoutScripts, 'h1', 4, 2);
  const h1 = h1List[0] || fallbackH1[0] || '';

  const subheadings = [
    ...extractTagTexts(contentRegion, 'h2', 6, 10),
    ...extractTagTexts(contentRegion, 'h3', 6, 8),
  ]
    .filter((h) => !/disclaimer|privacy policy|cookie|select a language/i.test(h))
    .slice(0, 8);

  const paragraphs = extractTagTexts(contentRegion, 'p', 32, 18).filter(
    (p) => !/cookie|privacy policy|all rights reserved|disclaimer.*attorney advertising/i.test(p)
  );
  const listItems = extractTagTexts(contentRegion, 'li', 18, 12).filter(
    (li) => li.length <= 160 && !/home|about us|contact|blog|practice areas/i.test(li)
  );

  // Extract CTA button / anchor text (prioritizing main content over header/nav links)
  const rawCtas = [
    ...extractTagTexts(contentRegion, 'button', 3, 15),
    ...extractTagTexts(contentRegion, 'a', 4, 25),
    ...extractTagTexts(withoutScripts, 'button', 3, 10),
    ...extractTagTexts(withoutScripts, 'a', 4, 25),
  ];
  const ctaPattern =
    /\b(?:free|consult(?:ation)?|review|evaluat(?:ion|e)|call|contact|chat|text|get help|start|claim|case|speak|schedule|book)\b/i;
  const ctaCandidates = Array.from(
    new Set(
      rawCtas.filter(
        (txt) =>
          txt.length >= 4 &&
          txt.length <= 58 &&
          ctaPattern.test(txt) &&
          !/disclaimer|privacy|terms of use|cookie/i.test(txt)
      )
    )
  ).slice(0, 6);

  const fullVisibleText = stripTags(withoutScripts);
  const signals = detectPageSignals(withoutScripts, fullVisibleText);

  const extractedHeadline = h1 || title || new URL(finalUrl).hostname;

  const bodyBlocks: string[] = [];
  if (metaDescription && !paragraphs.some((p) => p.includes(metaDescription.slice(0, 40)))) {
    bodyBlocks.push(metaDescription);
  }
  if (subheadings.length > 0) {
    bodyBlocks.push(`Key Sections: ${subheadings.slice(0, 5).join(' · ')}`);
  }
  for (const p of paragraphs.slice(0, 6)) {
    bodyBlocks.push(p);
  }
  if (bodyBlocks.length < 3 && listItems.length > 0) {
    bodyBlocks.push(listItems.slice(0, 5).join(' • '));
  }
  if (bodyBlocks.length === 0 && fullVisibleText) {
    bodyBlocks.push(fullVisibleText.slice(0, 1100));
  }

  let extractedBody = bodyBlocks.join('\n\n').trim();
  if (extractedBody.length > 1500) {
    extractedBody = `${extractedBody.slice(0, 1490).trim()}…`;
  }

  const extractedCta =
    ctaCandidates[0] ||
    (signals.detectedPhones[0] ? `Call ${signals.detectedPhones[0]}` : 'Request Free Case Review');

  return {
    url: requestedUrl,
    finalUrl,
    fetchedAt: new Date().toISOString(),
    title,
    metaDescription,
    h1,
    subheadings,
    ctaCandidates,
    extractedHeadline,
    extractedBody,
    extractedCta,
    signals,
  };
}
