import { afterEach, describe, expect, it, vi } from 'vitest';

import { loader } from './sitemap';

const get = (part?: string) => loader({ params: { part } } as never);

const stubSite = (opportunityCount = 2) => {
  vi.stubEnv('SITE_URL', 'https://example.fi');
  vi.stubEnv('API_URL', 'https://api.example.fi');
  vi.stubGlobal(
    'fetch',
    vi.fn(async () =>
      Response.json(
        Array.from({ length: opportunityCount }, (_, i) => ({
          id: `a0000000-0000-4000-8000-${String(i + 2).padStart(12, '0')}`,
          tyyppi: i % 2 === 0 ? 'TYOMAHDOLLISUUS' : 'KOULUTUSMAHDOLLISUUS',
        })),
      ),
    ),
  );
};

describe('sitemap loader', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('lists the home pages and each active opportunity in every language with its language versions', async () => {
    stubSite();

    const response = await get('1.xml');

    const xml = await response.text();
    const urls = [...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((match) => match[1]);
    expect(urls).toEqual([
      'https://example.fi/yksilo/fi',
      'https://example.fi/yksilo/sv',
      'https://example.fi/yksilo/en',
      'https://example.fi/yksilo/fi/tyomahdollisuus/a0000000-0000-4000-8000-000000000002',
      'https://example.fi/yksilo/sv/arbetsmojlighet/a0000000-0000-4000-8000-000000000002',
      'https://example.fi/yksilo/en/employment-opportunity/a0000000-0000-4000-8000-000000000002',
      'https://example.fi/yksilo/fi/koulutusmahdollisuus/a0000000-0000-4000-8000-000000000003',
      'https://example.fi/yksilo/sv/utbildningsmojlighet/a0000000-0000-4000-8000-000000000003',
      'https://example.fi/yksilo/en/learning-opportunity/a0000000-0000-4000-8000-000000000003',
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

  it('lists the parts in the index, with at most 1000 language groups in each', async () => {
    stubSite(2000);

    const xml = await (await get()).text();

    expect([...xml.matchAll(/<loc>(.*?)<\/loc>/g)].map((match) => match[1])).toEqual([
      'https://example.fi/yksilo/sitemaps/1.xml',
      'https://example.fi/yksilo/sitemaps/2.xml',
      'https://example.fi/yksilo/sitemaps/3.xml',
    ]);
    expect(xml).toContain('<sitemapindex');
  });

  it.each(['0.xml', '4.xml', 'x.xml'])('answers 404 for the part %s', async (part) => {
    stubSite(2000);

    expect((await get(part)).status).toBe(404);
  });

  it('answers 503 without caching when the API fails', async () => {
    stubSite();
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('timeout')));

    const response = await get('1.xml');

    expect(response.status).toBe(503);
    expect(response.headers.get('Cache-Control')).toBeNull();
  });
});
