import { afterEach, describe, expect, it, vi } from 'vitest';

import { loader } from './sitemap';

describe('sitemap loader', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('lists the home pages and each active opportunity in every language with its language versions', async () => {
    vi.stubEnv('SITE_URL', 'https://example.fi');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json([
          { id: 'a0000000-0000-4000-8000-000000000002', tyyppi: 'TYOMAHDOLLISUUS' },
          { id: 'b0000000-0000-4000-8000-000000000002', tyyppi: 'KOULUTUSMAHDOLLISUUS' },
        ]),
      ),
    );

    const response = await loader();

    const xml = await response.text();
    const urls = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((match) => match[1]);
    expect(urls).toEqual([
      'https://example.fi/yksilo/fi',
      'https://example.fi/yksilo/sv',
      'https://example.fi/yksilo/en',
      'https://example.fi/yksilo/fi/tyomahdollisuus/a0000000-0000-4000-8000-000000000002',
      'https://example.fi/yksilo/sv/arbetsmojlighet/a0000000-0000-4000-8000-000000000002',
      'https://example.fi/yksilo/en/employment-opportunity/a0000000-0000-4000-8000-000000000002',
      'https://example.fi/yksilo/fi/koulutusmahdollisuus/b0000000-0000-4000-8000-000000000002',
      'https://example.fi/yksilo/sv/utbildningsmojlighet/b0000000-0000-4000-8000-000000000002',
      'https://example.fi/yksilo/en/learning-opportunity/b0000000-0000-4000-8000-000000000002',
    ]);
    expect(xml).toContain(
      '<url><loc>https://example.fi/yksilo/sv/arbetsmojlighet/a0000000-0000-4000-8000-000000000002</loc>' +
        '<xhtml:link rel="alternate" hreflang="fi" href="https://example.fi/yksilo/fi/tyomahdollisuus/a0000000-0000-4000-8000-000000000002"/>' +
        '<xhtml:link rel="alternate" hreflang="sv" href="https://example.fi/yksilo/sv/arbetsmojlighet/a0000000-0000-4000-8000-000000000002"/>' +
        '<xhtml:link rel="alternate" hreflang="en" href="https://example.fi/yksilo/en/employment-opportunity/a0000000-0000-4000-8000-000000000002"/>' +
        '<xhtml:link rel="alternate" hreflang="x-default" href="https://example.fi/yksilo/fi/tyomahdollisuus/a0000000-0000-4000-8000-000000000002"/>' +
        '</url>',
    );
    expect(response.headers.get('Content-Type')).toBe('application/xml');
  });

  it('answers 503 without caching when the API fails', async () => {
    vi.stubEnv('SITE_URL', 'https://example.fi');
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('timeout')));

    const response = await loader();

    expect(response.status).toBe(503);
    expect(response.headers.get('Cache-Control')).toBeNull();
  });
});
