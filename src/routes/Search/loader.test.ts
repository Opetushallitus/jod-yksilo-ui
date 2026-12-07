import { describe, expect, it, vi } from 'vitest';

import loader from './loader';

const mocks = vi.hoisted(() => {
  const search = vi.fn();

  return {
    search,
    getState: vi.fn(() => ({
      search,
      query: '',
    })),
  };
});

vi.mock('@/stores/useSearchStore', () => ({
  useSearchStore: {
    getState: mocks.getState,
  },
}));

describe('search loader', () => {
  it('clears results without a validation error when q parameter is missing', async () => {
    const request = new Request('https://example.test/fi/haku');

    const data = await loader({
      context: {},
      params: {},
      request,
      url: new URL(request.url),
      pattern: '',
    });

    expect(mocks.search).toHaveBeenCalledWith('');
    expect(data).toEqual({ query: '', showMinLengthError: false });
  });

  it('preserves a short query and returns its validation error', async () => {
    const request = new Request('https://example.test/fi/haku?q=ab');

    const data = await loader({
      context: {},
      params: {},
      request,
      url: new URL(request.url),
      pattern: '',
    });

    expect(mocks.search).toHaveBeenCalledWith('ab');
    expect(data).toEqual({ query: 'ab', showMinLengthError: true });
  });

  it('keeps 3+ query trimmed before searching', async () => {
    const request = new Request('https://example.test/fi/haku?q=%20abc%20');

    const data = await loader({
      context: {},
      params: {},
      request,
      url: new URL(request.url),
      pattern: '',
    });

    expect(mocks.search).toHaveBeenCalledWith('abc');
    expect(data).toEqual({ query: 'abc', showMinLengthError: false });
  });
});
