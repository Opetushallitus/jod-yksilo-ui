import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { loader } from './loader.server';

const ID = 'b0000000-0000-4000-8000-000000000002';

describe('education opportunity server loader', () => {
  beforeEach(() => {
    vi.stubEnv('API_URL', 'https://api.example.fi');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('returns the opportunity with the places in the page language', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        Response.json({
          id: ID,
          aktiivinen: true,
          otsikko: { fi: 'Vartijan koulutus' },
          jakaumat: { kunta: { maara: 1, tyhjia: 0, arvot: [{ arvo: '020', osuus: 100 }] } },
        }),
      ),
    );

    expect(await loader({ params: { id: ID, lng: 'sv' } } as never)).toMatchObject({
      koulutusmahdollisuus: { id: ID },
      codesetValues: { kunta: [{ code: '020', value: 'Ackas' }] },
    });
  });
});
