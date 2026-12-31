import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { loader } from './loader.server';

const ID = 'a0000000-0000-4000-8000-000000000002';

const run = (id: string, lng = 'fi') => loader({ params: { id, lng } } as never) as Promise<unknown>;

const stubApi = (body: unknown, status = 200) => {
  const fetchMock = vi.fn(async () => Response.json(body, { status }));
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
};

describe('job opportunity server loader', () => {
  beforeEach(() => {
    vi.stubEnv('API_URL', 'https://api.example.fi');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('answers 404 for a non-UUID id without calling the API', async () => {
    const fetchMock = stubApi({});

    expect(await run('../../profiili')).toMatchObject({ init: { status: 404 } });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('answers 404 when the API does not know the id', async () => {
    stubApi({}, 404);

    expect(await run(ID)).toMatchObject({ init: { status: 404 } });
  });

  it('answers 404 for an inactive opportunity', async () => {
    stubApi({ id: ID, aktiivinen: false, jakaumat: {} });

    expect(await run(ID)).toMatchObject({ init: { status: 404 } });
  });

  it('answers 503 when the API fails', async () => {
    stubApi({}, 500);

    expect(await run(ID)).toMatchObject({ init: { status: 503 } });
  });

  it('retries a failed API call once', async () => {
    const fetchMock = vi
      .fn()
      .mockRejectedValueOnce(new Error('connection reset'))
      .mockResolvedValueOnce(Response.json({ id: ID, aktiivinen: true, jakaumat: {} }));
    vi.stubGlobal('fetch', fetchMock);

    expect(await run(ID)).toMatchObject({ tyomahdollisuus: { id: ID } });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    // One timeout covers both attempts, so the retry cannot outlast the Lambda.
    expect(fetchMock.mock.calls[1][1].signal).toBe(fetchMock.mock.calls[0][1].signal);
  });

  it('returns the opportunity with the codesets in the page language', async () => {
    stubApi({
      id: ID,
      aktiivinen: true,
      otsikko: { fi: 'Huvipuistonjohtaja', sv: 'Nöjesparkschef' },
      jakaumat: { kunta: { maara: 1, tyhjia: 0, arvot: [{ arvo: '020', osuus: 100 }] } },
    });

    expect(await run(ID, 'sv')).toMatchObject({
      tyomahdollisuus: { id: ID },
      codesetValues: { kunta: [{ code: '020', value: 'Ackas' }] },
    });
  });
});
