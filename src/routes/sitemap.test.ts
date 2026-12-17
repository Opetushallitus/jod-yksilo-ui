import { afterEach, describe, expect, it, vi } from 'vitest';

import { loader } from './sitemap';

describe('sitemap loader', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('lists the home pages and one localized URL per active opportunity and language', async () => {
    vi.stubEnv('SITE_URL', 'https://example.fi');
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json([
          { id: 'a0000000-0000-4000-8000-000000000002', tyyppi: 'TYOMAHDOLLISUUS', kieli: 'fi' },
          { id: 'a0000000-0000-4000-8000-000000000002', tyyppi: 'TYOMAHDOLLISUUS', kieli: 'sv' },
          { id: 'b0000000-0000-4000-8000-000000000002', tyyppi: 'KOULUTUSMAHDOLLISUUS', kieli: 'en' },
        ]),
      ),
    );

    const response = await loader();

    const urls = [...(await response.text()).matchAll(/<loc>(.*?)<\/loc>/g)].map((match) => match[1]);
    expect(urls).toEqual([
      'https://example.fi/yksilo/fi',
      'https://example.fi/yksilo/sv',
      'https://example.fi/yksilo/en',
      'https://example.fi/yksilo/fi/tyomahdollisuus/a0000000-0000-4000-8000-000000000002',
      'https://example.fi/yksilo/sv/arbetsmojlighet/a0000000-0000-4000-8000-000000000002',
      'https://example.fi/yksilo/en/learning-opportunity/b0000000-0000-4000-8000-000000000002',
    ]);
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
