import { afterEach, describe, expect, it, vi } from 'vitest';

import i18n from '@/i18n/config';

import { clientMiddleware } from './loader';

const run = (lng: string) =>
  clientMiddleware[0](
    { params: { lng }, request: new Request('http://localhost/yksilo/sv'), context: {} } as never,
    vi.fn(),
  );

describe('clientMiddleware', () => {
  afterEach(() => i18n.changeLanguage('fi'));

  it('should change the language if it is different from the current language', async () => {
    await run('sv');

    expect(i18n.language).toBe('sv');
  });

  it('should redirect an unsupported language to the default language', async () => {
    await expect(run('xx')).rejects.toMatchObject({ status: 302 });
  });
});
