import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const send = vi.hoisted(() => vi.fn());

vi.mock('@aws-sdk/client-s3', () => ({
  S3Client: class {
    send = send;
  },
  GetObjectCommand: class {
    input: unknown;
    constructor(input: unknown) {
      this.input = input;
    }
  },
}));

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

  it('reads the flags from the bucket when there is one', async () => {
    vi.stubEnv('FEATURES_BUCKET', 'features-bucket');
    send.mockResolvedValue({ Body: { transformToString: async () => JSON.stringify({ KOSKI: true }) } });
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    const { loadServerFeatures } = await import('./features.server');
    const { isFeatureEnabled } = await import('./features');

    await loadServerFeatures();

    expect(send.mock.calls[0][0].input).toEqual({ Bucket: 'features-bucket', Key: 'yksilo/config/features.json' });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(isFeatureEnabled('KOSKI')).toBe(true);
  });
});
