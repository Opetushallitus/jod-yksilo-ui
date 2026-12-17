import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('loadServerFeatures', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.stubEnv('SITE_URL', 'https://example.fi');
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it('keeps the previous flags when a refresh fails', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ KOSKI: true }))
      .mockRejectedValue(new Error('timeout'));
    vi.stubGlobal('fetch', fetchMock);
    const { loadServerFeatures } = await import('./features.server');
    const { isFeatureEnabled } = await import('./features');
    await loadServerFeatures();

    vi.setSystemTime(Date.now() + 61_000);
    await loadServerFeatures();

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(isFeatureEnabled('KOSKI')).toBe(true);
  });
});
