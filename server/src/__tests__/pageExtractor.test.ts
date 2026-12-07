import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  extractPageMessaging,
  validatePublicCrawlUrl,
} from '../../../shared/engine/pageExtractor.js';

describe('Page Messaging Extractor & SSRF Validator', () => {
  it('blocks private, localhost, and non-HTTP URLs while normalizing public URLs', () => {
    assert.equal(validatePublicCrawlUrl('examplelaw.com/oakland').toString(), 'https://examplelaw.com/oakland');
    assert.throws(() => validatePublicCrawlUrl('http://localhost:3001/api'));
    assert.throws(() => validatePublicCrawlUrl('http://127.0.0.1/admin'));
    assert.throws(() => validatePublicCrawlUrl('http://169.254.169.254/latest/meta-data'));
    assert.throws(() => validatePublicCrawlUrl('http://192.168.1.10'));
    assert.throws(() => validatePublicCrawlUrl('file:///etc/passwd'));
  });

  it('extracts headline, clean body copy, CTAs, and Bay Area PI trust signals from law firm HTML', () => {
    const sampleHtml = `
      <!doctype html>
      <html>
        <head>
          <title>Oakland Car Accident Lawyers | Bay Trial Counsel</title>
          <meta name="description" content="Injured on I-880 in Oakland? Speak with local Bay Area trial lawyers who handle Kaiser liens and 2026 SB 371 rideshare claims." />
          <script>window.analytics = "ignore this script text";</script>
        </head>
        <body>
          <nav><a href="/">Home</a><a href="/es">Hablamos Español</a></nav>
          <main>
            <h1>Oakland Car Accident Attorneys &mdash; Transparent 33.3% Fees</h1>
            <h2>Protecting Injured Families Across Oakland, San Jose &amp; San Francisco</h2>
            <p>After a serious crash on I-880 or US-101, medical bills from Highland Hospital and Kaiser Permanente subrogation liens pile up fast. We take zero upfront fees and 0% on your car repair check.</p>
            <p>Our 4.9-star Google Reviews reflect decades of Alameda County trial results, including 2026 SB 371 Uber and Lyft policy stacking.</p>
            <a href="tel:5105550199">Call (510) 555-0199 Free Consultation</a>
          </main>
          <footer>Oakland Office · Privacy Policy · All Rights Reserved</footer>
        </body>
      </html>
    `;

    const extracted = extractPageMessaging(sampleHtml, 'https://baytrialcounsel.example/oakland');
    assert.equal(extracted.h1, 'Oakland Car Accident Attorneys — Transparent 33.3% Fees');
    assert.ok(extracted.extractedBody.includes('Highland Hospital'));
    assert.ok(!extracted.extractedBody.includes('ignore this script text'));
    assert.ok(extracted.extractedCta.includes('510'));
    assert.equal(extracted.signals.hasLocalBayAreaAddressOrAreaCode, true);
    assert.ok(extracted.signals.detectedCities.includes('Oakland'));
    assert.ok(extracted.signals.detectedCities.includes('San Jose'));
    assert.equal(extracted.signals.hasMultilingualSupport, true);
    assert.ok(extracted.signals.detectedLanguages.includes('Spanish'));
    assert.equal(extracted.signals.hasFeeTransparency, true);
    assert.equal(extracted.signals.hasReviewsOrSocialProof, true);
    assert.equal(extracted.signals.hasMedicalLienInfo, true);
    assert.equal(extracted.signals.hasRideshareOr2026LawInfo, true);
    assert.equal(extracted.signals.hasClickToCall, true);
  });
});
