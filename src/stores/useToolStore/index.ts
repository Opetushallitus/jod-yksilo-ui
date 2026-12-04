import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { ammatit } from '@/api/ammatit';
import { client } from '@/api/client';
import { getTypedKoulutusMahdollisuusDetails, getTypedTyoMahdollisuusDetails } from '@/api/mahdollisuusService';
import { DEFAULT_PAGE_SIZE } from '@/constants';
import i18n from '@/i18n/config';
import { ehdotusDataToRecord, EhdotusRecord, sortingValues } from '@/routes/Tool/utils';
import type { MahdollisuusTyyppi, TypedMahdollisuus } from '@/routes/types';
import {
  filterByAmmattiryhmat,
  filterByEducationType,
  filterByJobType,
  filterByKesto,
  filterByKoulutusalat,
  filterByRegion,
  filterByToimialat,
} from '@/stores/useToolStore/filters';
import {
  DEFAULT_FILTERS,
  DEFAULT_SORTING,
  type ToolFilters,
  type ToolState,
} from '@/stores/useToolStore/ToolStoreModel';
import { paginate } from '@/utils';
import { getToimialaLuokitus, mapKoulutusCodesToLabels } from '@/utils/codes/codes';

const SUOSIKIT_PATH = '/api/profiili/suosikit';
export const DEFAULT_PAINOTUS = 50;

export const getEffectivePainotus = (
  state: Pick<
    ToolState,
    | 'osaamiset'
    | 'osaamisetVapaateksti'
    | 'kuvaukset'
    | 'kiinnostukset'
    | 'kiinnostuksetVapaateksti'
    | 'osaamisKiinnostusPainotus'
  >,
  lang: string,
): { value: number; disabled: boolean } => {
  const hasOsaamiset =
    state.osaamiset.length > 0 || state.kuvaukset.length > 0 || !!state.osaamisetVapaateksti?.[lang]?.trim();
  const hasKiinnostukset = state.kiinnostukset.length > 0 || !!state.kiinnostuksetVapaateksti?.[lang]?.trim();
  if (!hasOsaamiset && !hasKiinnostukset) {
    return { value: DEFAULT_PAINOTUS, disabled: true };
  }
  if (!hasOsaamiset) {
    return { value: 100, disabled: true };
  }
  if (!hasKiinnostukset) {
    return { value: 0, disabled: true };
  }
  return { value: state.osaamisKiinnostusPainotus, disabled: false };
};

let abortController = new AbortController();

export const useToolStore = create<ToolState>()(
  persist(
    (set, get) => ({
      tavoitteet: {},
      ammattiryhmaNimet: {},
      osaamiset: [],
      kiinnostukset: [],
      kiinnostuksetVapaateksti: undefined,
      kuvaukset: [],
      suosikit: [],
      suosikitLoading: false,
      osaamisKiinnostusPainotus: DEFAULT_PAINOTUS,
      kiinnostusPainotus: DEFAULT_PAINOTUS,
      mahdollisuusEhdotukset: {},
      tyomahdollisuudet: [],
      koulutusmahdollisuudet: [],
      mixedMahdollisuudet: [],
      ehdotuksetLoading: false,
      ehdotuksetPageSize: DEFAULT_PAGE_SIZE,
      mahdollisuudetLoading: false,
      filteredMahdollisuudetCount: 0,
      filteredKoulutusMahdollisuudetCount: 0,
      filteredTyomahdollisuudetCount: 0,
      ehdotuksetPageNr: 1,
      ehdotuksetCount: { TYOMAHDOLLISUUS: 0, KOULUTUSMAHDOLLISUUS: 0 },
      sorting: DEFAULT_SORTING,
      filters: DEFAULT_FILTERS,
      settingsHaveChanged: false,
      shouldFetchData: true,
      previousEhdotusUpdateLang: '',
      reset: () => {
        set({
          osaamiset: [],
          osaamisetVapaateksti: undefined,
          kiinnostukset: [],
          kiinnostuksetVapaateksti: undefined,
          kuvaukset: [],
          mahdollisuusEhdotukset: {},
          tyomahdollisuudet: [],
          koulutusmahdollisuudet: [],
          mixedMahdollisuudet: [],
          filters: DEFAULT_FILTERS,
          sorting: DEFAULT_SORTING,
          osaamisKiinnostusPainotus: DEFAULT_PAINOTUS,
          suosikit: [],
        });
      },
      resetSettings: () => {
        set({
          filters: DEFAULT_FILTERS,
          sorting: DEFAULT_SORTING,
          settingsHaveChanged: true,
          shouldFetchData: true,
          osaamisKiinnostusPainotus: DEFAULT_PAINOTUS,
        });
      },

      invalidateToimialaFilters: () => {
        const luokitus = getToimialaLuokitus();
        if (get().toimialaLuokitus === luokitus) {
          return;
        }
        // The active TOL version changed under a session that already had toimiala filters
        // selected. The same section letter denotes a different industry in TOL 2008 and
        // TOL 2025, so drop the selections instead of letting them silently change meaning.
        set({ toimialaLuokitus: luokitus, filters: { ...get().filters, toimialat: [] } });
      },
      setOsaamiset: (state) => {
        set({ osaamiset: state, shouldFetchData: true, settingsHaveChanged: true });
      },
      setOsaamisetVapaateksti: (state) => {
        set({ osaamisetVapaateksti: state, shouldFetchData: true, settingsHaveChanged: true });
      },
      setKiinnostukset: (state) => {
        set({ kiinnostukset: state, shouldFetchData: true, settingsHaveChanged: true });
      },
      setKiinnostuksetVapaateksti: (state) => {
        set({ kiinnostuksetVapaateksti: state, shouldFetchData: true, settingsHaveChanged: true });
      },
      setKuvaukset: (state) => {
        set({ kuvaukset: state, shouldFetchData: true, settingsHaveChanged: true });
      },
      setSuosikit: (state) => set({ suosikit: state }),
      setOsaamisKiinnostusPainotus: (state: number) => {
        set({ osaamisKiinnostusPainotus: state, shouldFetchData: true, settingsHaveChanged: true });
      },
      updateEhdotukset: async (lang: string, signal?: AbortSignal) => {
        const { osaamiset, osaamisetVapaateksti, kiinnostukset, kiinnostuksetVapaateksti, kuvaukset } = get();
        const painotus = getEffectivePainotus(get(), lang).value;

        set({ ehdotuksetLoading: true });
        try {
          const { data: mahdollisuusData } = await client.POST('/api/ehdotus/mahdollisuudet', {
            body: {
              osaamiset: osaamiset.map((item) => item.id),
              osaamisetVapaateksti: osaamisetVapaateksti?.[lang],
              osaamisPainotus: (100 - painotus) / 100,
              kiinnostukset: kiinnostukset.map((item) => item.id),
              kiinnostuksetVapaateksti: kiinnostuksetVapaateksti?.[lang],
              kiinnostusPainotus: painotus / 100,
              escoListPainotus: 0.5,
              openTextPainotus: 0.5,
              kuvaukset: kuvaukset.map((k) => {
                return {
                  tyyppi: k.tyyppi,
                  id: k.id,
                };
              }),
            },
            signal,
            headers: { 'Content-Language': lang },
          });

          const mahdollisuusEhdotukset = ehdotusDataToRecord(mahdollisuusData ?? []);

          set({
            mahdollisuusEhdotukset,
            ehdotuksetLoading: false,
            ehdotuksetCount: {
              TYOMAHDOLLISUUS:
                mahdollisuusData?.filter((m) => m.ehdotusMetadata?.tyyppi === 'TYOMAHDOLLISUUS').length ?? 0,
              KOULUTUSMAHDOLLISUUS:
                mahdollisuusData?.filter((m) => m.ehdotusMetadata?.tyyppi === 'KOULUTUSMAHDOLLISUUS').length ?? 0,
            },
            shouldFetchData: false,
            previousEhdotusUpdateLang: i18n.language,
          });
        } catch (error) {
          if ((error as Error).name !== 'AbortError') {
            set({
              mahdollisuusEhdotukset: {},
              ehdotuksetLoading: false,
              ehdotuksetCount: {
                TYOMAHDOLLISUUS: 0,
                KOULUTUSMAHDOLLISUUS: 0,
              },
            });
          }
        }
      },

      fetchMahdollisuudetPage: async (signal, newPage = 1) => {
        const { filters, ehdotuksetPageSize, sorting } = get();
        const { opportunityType } = filters;
        let ehdotukset: EhdotusRecord = get().mahdollisuusEhdotukset;
        const updateTyoMahdollisuudet = async (sortedMixedMahdollisuudet: TypedMahdollisuus[], pagedIds: string[]) => {
          const ehdotukset = get().mahdollisuusEhdotukset;
          const tyomahdollisuusIds = pagedIds.filter((id) => ehdotukset[id].tyyppi === 'TYOMAHDOLLISUUS');
          const tyomahdollisuudet = await getTypedTyoMahdollisuusDetails(tyomahdollisuusIds);
          sortedMixedMahdollisuudet.push(...tyomahdollisuudet);
          set({ tyomahdollisuudet });
        };
        const updateKoulutusMahdollisuudet = async (
          sortedMixedMahdollisuudet: TypedMahdollisuus[],
          pagedIds: string[],
        ) => {
          const ehdotukset = get().mahdollisuusEhdotukset;
          const koulutusmahdollisuusIds = pagedIds.filter((id) => ehdotukset[id].tyyppi === 'KOULUTUSMAHDOLLISUUS');
          const koulutusmahdollisuudet =
            await getTypedKoulutusMahdollisuusDetails(koulutusmahdollisuusIds).then(mapKoulutusCodesToLabels);
          sortedMixedMahdollisuudet.push(...koulutusmahdollisuudet);
          set({ koulutusmahdollisuudet });
        };

        // apply ID sorting and filter
        const filteredEhdotukset = await filterEhdotukset(filters);
        const allSortedIds = filteredEhdotukset.map(([key]) => key);
        const filteredKoulutusMahdollisuudetCount = filteredEhdotukset.filter(
          ([, meta]) => meta.tyyppi === 'KOULUTUSMAHDOLLISUUS',
        ).length;
        const filteredTyomahdollisuudetCount = filteredEhdotukset.filter(
          ([, meta]) => meta.tyyppi === 'TYOMAHDOLLISUUS',
        ).length;

        set({
          filteredKoulutusMahdollisuudetCount,
          filteredTyomahdollisuudetCount,
          filteredMahdollisuudetCount: allSortedIds.length,
          mahdollisuudetLoading: true,
        });

        try {
          const sortedMixedMahdollisuudet: TypedMahdollisuus[] = [];

          // paginate before fetch to fetch only the ids of selected newPage
          const pagedIds = paginate(allSortedIds, newPage, ehdotuksetPageSize);

          if (opportunityType.includes('ALL') || opportunityType.length == 0) {
            await updateKoulutusMahdollisuudet(sortedMixedMahdollisuudet, pagedIds);
            await updateTyoMahdollisuudet(sortedMixedMahdollisuudet, pagedIds);
          } else {
            if (opportunityType.includes('TYOMAHDOLLISUUS') || opportunityType.length === 0) {
              await updateTyoMahdollisuudet(sortedMixedMahdollisuudet, pagedIds);
            }
            if (opportunityType.includes('KOULUTUSMAHDOLLISUUS') || opportunityType.length === 0) {
              await updateKoulutusMahdollisuudet(sortedMixedMahdollisuudet, pagedIds);
            }
          }

          const allHavePisteet = sortedMixedMahdollisuudet.every((m) => ehdotukset[m.id]?.pisteet !== undefined);

          // Apply final sorting of page items based on selected sorting
          sortedMixedMahdollisuudet.sort((a, b) =>
            sorting === sortingValues.RELEVANCE && allHavePisteet
              ? // sort by scores
                (ehdotukset[b.id]?.pisteet ?? 0) - (ehdotukset[a.id]?.pisteet ?? 0)
              : // sort by backend provided lexicalOrder
                ehdotukset[a.id].aakkosIndeksi - ehdotukset[b.id].aakkosIndeksi,
          );

          // Fetch ammattiryhma names if they are not already loaded
          const ammattiryhmaNimet = { ...get().ammattiryhmaNimet };

          const ammattiryhmaUris = sortedMixedMahdollisuudet
            .filter((m) => m.ammattiryhma?.uri && !ammattiryhmaNimet?.[m.ammattiryhma.uri])
            .map((m) => m.ammattiryhma!.uri);

          if (ammattiryhmaUris.length > 0) {
            const ammattiryhmat = await ammatit.find(ammattiryhmaUris);
            ammattiryhmat.forEach((ar) => {
              ammattiryhmaNimet[ar.uri] = ar.nimi;
            });
          }

          set({
            ammattiryhmaNimet,
            ehdotuksetPageNr: newPage,
            mahdollisuudetLoading: false,
            mixedMahdollisuudet: sortedMixedMahdollisuudet,
          });
        } catch (_error) {
          console.error(_error);
          set({
            mixedMahdollisuudet: [],
            koulutusmahdollisuudet: [],
            tyomahdollisuudet: [],
            mahdollisuudetLoading: false,
          });
        }

        async function filterEhdotukset(filters: ToolFilters) {
          const {
            opportunityType: filter,
            region,
            toimialat,
            koulutusalat,
            ammattiryhmat,
            jobOpportunityType,
            educationOpportunityType,
            minDuration,
            maxDuration,
          } = filters;

          if (Object.keys(ehdotukset).length === 0 || i18n.language !== get().previousEhdotusUpdateLang) {
            await get().updateEhdotukset(i18n.language, signal);
            set({ previousEhdotusUpdateLang: i18n.language });
          }
          ehdotukset = get().mahdollisuusEhdotukset;

          const allHavePisteet = Object.values(ehdotukset).every((meta) => meta.pisteet !== undefined);

          return Object.entries(ehdotukset ?? [])
            .filter(([, meta]) => {
              // If filter is empty, return all items
              if (filter.length === 0) {
                return true;
              }
              // If 'ALL' is included, return all items regardless of type
              if (filter.includes('ALL')) {
                return true;
              }
              // Otherwise, only include items whose type is in the filter
              return filter.includes(meta.tyyppi);
            })
            .filter(([, meta]) => {
              return (
                filterByJobType(jobOpportunityType, meta) &&
                filterByEducationType(educationOpportunityType, meta) &&
                filterByAmmattiryhmat(ammattiryhmat, meta) &&
                filterByRegion(region, meta) &&
                filterByToimialat(toimialat, meta) &&
                filterByKoulutusalat(koulutusalat, meta) &&
                filterByKesto(minDuration, maxDuration, meta)
              );
            })
            .sort(([, metadataA], [, metadataB]) =>
              sorting === sortingValues.RELEVANCE && allHavePisteet
                ? (metadataB?.pisteet ?? 0) - (metadataA?.pisteet ?? 0)
                : (metadataA?.aakkosIndeksi ?? 0) - (metadataB?.aakkosIndeksi ?? 0),
            );
        }
      },

      updateEhdotuksetAndTyomahdollisuudet: async (loggedIn: boolean, forceFetchData) => {
        const { updateEhdotukset, fetchMahdollisuudetPage, updateSuosikit, shouldFetchData } = get();

        abortController.abort();
        abortController = new AbortController();
        const signal = abortController.signal;

        if (shouldFetchData || forceFetchData) {
          await updateEhdotukset(i18n.language, signal);
        }
        await fetchMahdollisuudetPage(signal, 1);
        await updateSuosikit(loggedIn);
        set({ settingsHaveChanged: false });
      },

      toggleSuosikki: async (kohdeId: string, tyyppi: MahdollisuusTyyppi) => {
        const { suosikitLoading, suosikit, updateSuosikit } = get();

        if (suosikitLoading) {
          return;
        }

        const favorite = suosikit.find((s) => s.kohdeId === kohdeId);
        set({ suosikitLoading: true });
        try {
          if (favorite?.id) {
            await client.DELETE(SUOSIKIT_PATH, {
              params: {
                query: { id: favorite.id },
              },
            });
          } else {
            globalThis._paq?.push(['trackEvent', 'yksilo.Suosikit', 'Lisäys', kohdeId]);
            await client.POST(SUOSIKIT_PATH, {
              body: {
                kohdeId,
                tyyppi,
              },
            });
          }
          await updateSuosikit(true);
        } catch (_error) {
          // Error, do nothing
        }
        set({ suosikitLoading: false });
      },

      updateSuosikit: async (loggedIn: boolean) => {
        set({ suosikitLoading: true });
        try {
          const { data: suosikit = [] } = loggedIn ? await client.GET(SUOSIKIT_PATH) : { data: [] };
          set({ suosikit });
        } catch (_error) {
          set({ suosikit: get().suosikit ?? [] });
        }
        set({ suosikitLoading: false });
      },

      setSorting: (state) => {
        set({ sorting: state, settingsHaveChanged: true });
      },
      setFilters: (state) => {
        set({ filters: state });
      },
      setSettingsHaveChanged: (state) => {
        set({ settingsHaveChanged: state });
      },
      setDurationFilter: (minDuration: number, maxDuration: number) => {
        set((state) => ({
          settingsHaveChanged: true,
          filters: {
            ...state.filters,
            minDuration,
            maxDuration,
          },
        }));
      },

      setArrayFilter: (name, value) => {
        const { filters } = get();

        // Init if not exists
        if (!filters[name]) {
          filters[name] = [];
        }

        set((state) => ({
          settingsHaveChanged: true,
          filters: {
            ...state.filters,
            [name]:
              value && filters[name] && (filters[name] as string[]).includes(value)
                ? filters[name].filter((v) => v !== value)
                : [...(state.filters[name] ?? []), value],
          },
        }));
      },

      addToArray: (name, value) => {
        const { filters } = get();
        // Init if not exists
        if (!filters[name]) {
          filters[name] = [];
        }
        set((state) => {
          const currentArray = (state.filters[name] as string[]) ?? [];
          if (value && !currentArray.includes(value)) {
            return {
              settingsHaveChanged: true,
              filters: {
                ...state.filters,
                [name]: [...currentArray, value],
              },
            };
          }
          return state; // No change if value falsy or already exists
        });
      },

      addAmmattiryhmaToFilter: (ammattiryhma: string) => {
        set((state) => ({
          settingsHaveChanged: true,
          filters: {
            ...state.filters,
            ammattiryhmat: [...state.filters.ammattiryhmat, ammattiryhma],
          },
        }));
      },

      removeAmmattiryhmaFromFilter: (ammattiryhma: string) => {
        set((state) => ({
          settingsHaveChanged: true,
          filters: {
            ...state.filters,
            ammattiryhmat: state.filters.ammattiryhmat.filter((ar: string) => ar !== ammattiryhma),
          },
        }));
      },

      fillAmmattiryhmaNimet: async (ammattiryhmaUrit: string[]) => {
        const ammattiryhmaNimet = { ...get().ammattiryhmaNimet };
        const ammattiryhmat = await ammatit.find(ammattiryhmaUrit);
        ammattiryhmat.forEach((ar) => {
          ammattiryhmaNimet[ar.uri] = ar.nimi;
        });
        set({
          ammattiryhmaNimet,
        });
      },

      virtualAssistantOpen: false,
      setVirtualAssistantOpen: (state) => {
        set({ virtualAssistantOpen: state });
      },
    }),
    {
      name: 'tool-storage',
      storage: createJSONStorage(() => sessionStorage),
      version: 6,
      migrate: () => {
        sessionStorage.removeItem('tool-storage');
      },
    },
  ),
);
