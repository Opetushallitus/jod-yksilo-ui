import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { ammatit } from '@/api/ammatit';
import { client } from '@/api/client';
import { getTypedKoulutusMahdollisuusDetails, getTypedTyoMahdollisuusDetails } from '@/api/mahdollisuusService';
import type { components } from '@/api/schema';
import i18n from '@/i18n/config';
import type { OpportunitySortingValue } from '@/routes/Tool/utils';
import type { TypedMahdollisuus } from '@/routes/types';
import { DEFAULT_SORTING } from '@/stores/useToolStore/ToolStoreModel';
import { paginate } from '@/utils';
import { getEducationCodesetValues } from '@/utils/codes/codes';

let abortController = new AbortController();
let searchGeneration = 0;

interface SearchStoreState {
  query: string;
  allMetadata: components['schemas']['MahdollisuusDto'][];
  filteredMetadata: components['schemas']['MahdollisuusDto'][];
  filteredResults: TypedMahdollisuus[];
  isLoading: boolean;
  resultsPageSize: number;
  resultsPageNr: number;
  sorting: OpportunitySortingValue;
  previousEhdotusUpdateLang: string;
  settingsHaveChanged?: boolean;
  hasSearchedOnce?: boolean;
  koulutusalaNimet: Awaited<ReturnType<typeof getEducationCodesetValues>>;
  ammattiryhmaNimet: Record<string, components['schemas']['LokalisoituTeksti']>;
  filters: {
    ammatti: boolean;
    muuTyomahdollisuus: boolean;
    tutkinto: boolean;
    muuKoulutusmahdollisuus: boolean;
  };

  search: (query: string) => Promise<void>;
  setQuery: (query: string) => void;
  fetchPage: (pageNr?: number) => Promise<void>;
  setPageNr: (pageNr: number) => void;
  toggleFilter: (name: keyof SearchStoreState['filters']) => void;
  applyFilters: () => components['schemas']['MahdollisuusDto'][];
}

export const useSearchStore = create<SearchStoreState>()(
  persist(
    (set, get) => ({
      allMetadata: [],
      filteredMetadata: [],
      filteredResults: [],

      toggleFilter: (name) => {
        const { filters, fetchPage } = get();
        set({ filters: { ...filters, [name]: !filters[name] } });
        void fetchPage(1);
      },
      filters: {
        ammatti: false,
        muuTyomahdollisuus: false,
        tutkinto: false,
        muuKoulutusmahdollisuus: false,
      },
      isLoading: false,
      previousEhdotusUpdateLang: '',
      query: '',
      resultsPageNr: 1,
      resultsPageSize: 10,
      settingsHaveChanged: false,
      sorting: DEFAULT_SORTING,
      koulutusalaNimet: [],
      ammattiryhmaNimet: {},
      setPageNr: (resultsPageNr: number) => set({ resultsPageNr }),
      setQuery: (query: string) => set({ query }),
      fetchPage: async (pageNr = 1) => {
        const generation = searchGeneration;
        const { resultsPageSize, applyFilters } = get();
        const filteredMetadata = applyFilters();

        set({ isLoading: true });

        const ids = paginate(
          filteredMetadata.map((item) => item.id),
          pageNr,
          resultsPageSize,
        );

        const tyomahdollisuusIds = ids.filter(
          (id) => filteredMetadata.find((item) => item.id === id)?.tyyppi === 'TYOMAHDOLLISUUS',
        );

        const koulutusmahdollisuusIds = ids.filter(
          (id) => filteredMetadata.find((item) => item.id === id)?.tyyppi === 'KOULUTUSMAHDOLLISUUS',
        );

        const [tyomahdollisuudet, koulutusmahdollisuudet] = await Promise.all([
          getTypedTyoMahdollisuusDetails(tyomahdollisuusIds),
          getTypedKoulutusMahdollisuusDetails(koulutusmahdollisuusIds),
        ]);

        const ammattiryhmaUris = [
          ...new Set(tyomahdollisuudet.flatMap((m) => (m.ammattiryhma?.uri ? [m.ammattiryhma.uri] : []))),
        ];
        const [koulutusalaNimet, ammattiryhmat] = await Promise.all([
          koulutusmahdollisuusIds.length > 0
            ? getEducationCodesetValues(
                koulutusmahdollisuudet.filter((k) => !!k.yleisinKoulutusala).map((k) => k.yleisinKoulutusala as string),
              ).then((res) => res.map((r) => ({ code: `${r.code}#1`, value: r.value })))
            : [],
          ammatit.find(ammattiryhmaUris),
        ]);

        // Re-order results to match the original backend ranking (ids order)
        const allResults = tyomahdollisuudet.concat(koulutusmahdollisuudet);
        const resultsById = new Map(allResults.map((item) => [item.id, item]));
        const orderedResults = ids.map((id) => resultsById.get(id)).filter((item) => item !== undefined);

        if (generation !== searchGeneration) return;
        set({
          isLoading: false,
          resultsPageNr: pageNr,
          koulutusalaNimet,
          ammattiryhmaNimet: Object.fromEntries(ammattiryhmat.map((ar) => [ar.uri, ar.nimi])),
          filteredResults: orderedResults,
        });
      },
      applyFilters: () => {
        // Apply filters
        const { filters, allMetadata } = get();

        const filteredMetadata = [];
        const allFalseOrTrue =
          Object.values(filters).every((value) => value === false) ||
          Object.values(filters).every((value) => value === true);

        // If all or no filters are selected, return all results
        if (allFalseOrTrue) {
          filteredMetadata.push(...allMetadata);
        }
        if (filters.ammatti) {
          filteredMetadata.push(...allMetadata.filter((item) => item.aineisto === 'AMMATTITIETO'));
        }
        if (filters.muuTyomahdollisuus) {
          filteredMetadata.push(...allMetadata.filter((item) => item.aineisto === 'TMT'));
        }
        if (filters.tutkinto) {
          filteredMetadata.push(...allMetadata.filter((item) => item.koulutusTyyppi === 'TUTKINTO'));
        }
        if (filters.muuKoulutusmahdollisuus) {
          filteredMetadata.push(...allMetadata.filter((item) => item.koulutusTyyppi === 'EI_TUTKINTO'));
        }
        set({ filteredMetadata });
        return filteredMetadata;
      },
      search: async (query: string) => {
        const trimmedQuery = query.trim();
        searchGeneration++;
        abortController.abort();
        abortController = new AbortController();
        const signal = abortController.signal;

        if (trimmedQuery.length < 3) {
          set({
            query: trimmedQuery,
            allMetadata: [],
            filteredMetadata: [],
            filteredResults: [],
            resultsPageNr: 1,
            koulutusalaNimet: [],
            ammattiryhmaNimet: {},
            hasSearchedOnce: false,
            isLoading: false,
          });
          return;
        }

        set({ query: trimmedQuery, hasSearchedOnce: true, isLoading: true });

        const { data = [], error } = await client
          .GET('/api/mahdollisuudet/haku', {
            params: {
              query: {
                kieli: i18n.language as 'fi' | 'sv' | 'en',
                teksti: trimmedQuery,
              },
            },
            signal,
          })
          .catch((error: unknown) => {
            if (signal.aborted) return { data: [], error: undefined };
            throw error;
          });
        if (signal.aborted) return;

        if (error || !data || data.length === 0) {
          set({ isLoading: false, allMetadata: [], filteredResults: [], filteredMetadata: [] });
          if (error) {
            console.error('Search error:', error);
          }
        }

        set({ allMetadata: data, isLoading: false });

        await get().fetchPage(1);
      },
    }),
    {
      name: 'search-storage',
      storage: createJSONStorage(() => sessionStorage),
      version: 0,
      migrate: () => {
        sessionStorage.removeItem('search-storage');
      },
    },
  ),
);
