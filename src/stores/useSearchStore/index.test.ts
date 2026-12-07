import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';

import { client } from '@/api/client';

import { useSearchStore } from '.';

const mocks = vi.hoisted(() => ({
  GET: vi.fn(),
}));

vi.mock('@/api/client', () => ({
  client: {
    GET: mocks.GET,
  },
}));

describe('useSearchStore search normalization', () => {
  const GET = client.GET as Mock;

  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
    useSearchStore.setState({
      query: '',
      allMetadata: [],
      filteredMetadata: [],
      filteredResults: [],
      hasSearchedOnce: false,
      isLoading: false,
      resultsPageNr: 1,
    });
    GET.mockImplementation((url: string) => {
      if (url === '/api/tyomahdollisuudet' || url === '/api/koulutusmahdollisuudet') {
        return Promise.resolve({
          data: {
            sisalto: [],
            sivuja: 1,
          },
          error: null,
        });
      }

      if (url === '/api/mahdollisuudet/haku') {
        return Promise.resolve({ data: [], error: null });
      }

      return Promise.resolve({ data: { sisalto: [] }, error: null });
    });
  });

  it.each(['', 'ab', '   ', '  ab  '])(
    'blocks invalid query %j and clears previously loaded results',
    async (query) => {
      useSearchStore.setState({
        query: 'previous',
        allMetadata: [{ id: 'old', tyyppi: 'TYOMAHDOLLISUUS' }],
        filteredMetadata: [{ id: 'old', tyyppi: 'TYOMAHDOLLISUUS' }],
        hasSearchedOnce: true,
        resultsPageNr: 3,
      });

      await useSearchStore.getState().search(query);

      expect(GET).not.toHaveBeenCalled();
      expect(useSearchStore.getState()).toMatchObject({
        query: query.trim(),
        allMetadata: [],
        filteredMetadata: [],
        filteredResults: [],
        hasSearchedOnce: false,
        isLoading: false,
        resultsPageNr: 1,
      });
    },
  );

  it('does not restore an older response after an invalid query', async () => {
    let resolveSearch!: (value: unknown) => void;
    GET.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveSearch = resolve;
        }),
    );
    const pending = useSearchStore.getState().search('abc');
    await useSearchStore.getState().search('ab');
    resolveSearch({ data: [{ id: 'old', tyyppi: 'TYOMAHDOLLISUUS' }] });
    await pending;
    expect(GET).toHaveBeenCalledTimes(1);
    expect(useSearchStore.getState()).toMatchObject({
      query: 'ab',
      allMetadata: [],
      filteredResults: [],
      hasSearchedOnce: false,
      isLoading: false,
    });
  });

  it('handles an aborted request when clearing the search', async () => {
    GET.mockImplementationOnce(
      (_url: string, options: { signal: AbortSignal }) =>
        new Promise((_, reject) => {
          options.signal.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
        }),
    );
    const pending = useSearchStore.getState().search('abc');
    await useSearchStore.getState().search('');
    await expect(pending).resolves.toBeUndefined();
    expect(useSearchStore.getState()).toMatchObject({ query: '', allMetadata: [], isLoading: false });
  });

  it('keeps 3+ query and performs normal search', async () => {
    await useSearchStore.getState().search('abc');

    expect(GET).toHaveBeenCalledWith('/api/mahdollisuudet/haku', {
      params: {
        query: {
          kieli: 'fi',
          teksti: 'abc',
        },
      },
      signal: expect.any(AbortSignal),
    });
    expect(useSearchStore.getState().query).toBe('abc');
  });
});
