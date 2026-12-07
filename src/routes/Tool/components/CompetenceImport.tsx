import React from 'react';
import toast from 'react-hot-toast/headless';
import { useTranslation } from 'react-i18next';
import { useLoaderData, useRevalidator } from 'react-router';
import { useShallow } from 'zustand/shallow';

import { Button } from '@jod/design-system';

import { components } from '@/api/schema';
import { type FilterData, useInitializeFilters } from '@/hooks/useInitializeFilters';
import { useModal } from '@/hooks/useModal';
import { useSessionGuardedAction } from '@/hooks/useSessionGuardedAction';
import { CompetenceFilters } from '@/routes/Profile/Competences/CompetenceFilters';
import { CompetenceSourceType, FILTERS_ORDER, type FiltersType } from '@/routes/Profile/Competences/constants';
import { CompetenceDataGroup } from '@/routes/Profile/Competences/loader';
import type { OsaaminenLahdeTyyppi } from '@/routes/types';
import { useIsLoggedIn } from '@/stores/useSessionManagerStore';
import { useToolStore } from '@/stores/useToolStore';
import { hasLocalizedText, removeDuplicatesByKey } from '@/utils';

import type { ToolLoaderData } from '../loader';

export const CompetenceImport = ({ onImportSuccess }: { onImportSuccess?: () => void }) => {
  const { t } = useTranslation();
  const { showDialog } = useModal();

  // Store current filter selection for access in confirm handler
  const selectedFiltersRef = React.useRef<FiltersType | null>(null);
  const handleFiltersChange = React.useCallback((filters: FiltersType) => {
    selectedFiltersRef.current = filters;
  }, []);

  const {
    storeOsaamiset,
    storeKiinnostukset,
    storeKuvaukset,
    setOsaamiset,
    setOsaamisetVapaateksti,
    setKiinnostukset,
    setKiinnostuksetVapaateksti,
    setKuvaukset,
  } = useToolStore(
    useShallow((state) => ({
      storeOsaamiset: state.osaamiset,
      storeKiinnostukset: state.kiinnostukset,
      storeKuvaukset: state.kuvaukset,
      setOsaamiset: state.setOsaamiset,
      setOsaamisetVapaateksti: state.setOsaamisetVapaateksti,
      setKiinnostukset: state.setKiinnostukset,
      setKiinnostuksetVapaateksti: state.setKiinnostuksetVapaateksti,
      setKuvaukset: state.setKuvaukset,
    })),
  );
  const {
    toimenkuvat,
    koulutukset,
    toiminnot,
    muutOsaamiset,
    muutOsaamisetVapaateksti,
    osaamiset,
    kiinnostukset,
    kiinnostuksetVapaateksti,
  } = useLoaderData<ToolLoaderData>();
  const isLoggedIn = useIsLoggedIn();

  const guardedAction = useSessionGuardedAction();

  const filterData: FilterData = React.useMemo(
    () => ({
      toimenkuvat,
      koulutukset,
      toiminnot,
      muutOsaamiset,
      kiinnostukset,
      muutOsaamisetVapaateksti,
      kiinnostuksetVapaateksti,
    }),
    [
      toimenkuvat,
      koulutukset,
      toiminnot,
      muutOsaamiset,
      kiinnostukset,
      muutOsaamisetVapaateksti,
      kiinnostuksetVapaateksti,
    ],
  );

  const importKuvauksetFromProfile = React.useCallback(
    (
      mappedSelectedCompetences: {
        id: string[];
        tyyppi: CompetenceSourceType;
      }[],
      tyyppi: 'TOIMENKUVA' | 'KOULUTUS' | 'TOIMINTO' | 'MUU_OSAAMINEN',
      competenceDataGroup: CompetenceDataGroup[],
    ) =>
      mappedSelectedCompetences
        .filter((o) => o.tyyppi === tyyppi)
        .flatMap((o) => o.id)
        .map((id) => {
          return competenceDataGroup
            .flatMap(
              (group) =>
                group.data as {
                  id?: string;
                  kuvaus?: components['schemas']['LokalisoituTeksti'];
                }[],
            )
            .find((item) => item?.id === id);
        })
        .filter((d) => d?.id && d?.kuvaus)
        .map((d) => {
          return {
            id: d!.id!,
            tyyppi,
            teksti: d!.kuvaus as components['schemas']['LokalisoituTeksti'],
          };
        }),
    [],
  );

  const onCompetenceImportConfirm = React.useCallback(() => {
    try {
      const selectedFilters: FiltersType = selectedFiltersRef.current ?? {
        TOIMENKUVA: [],
        KOULUTUS: [],
        TOIMINTO: [],
        MUU_OSAAMINEN: [],
        KIINNOSTUS: [],
      };

      const mappedSelectedCompetences = FILTERS_ORDER.flatMap((tyyppi) =>
        (selectedFilters[tyyppi] ?? [])
          .filter((sf) => sf.checked)
          .map((f) => ({
            id: f.value,
            tyyppi: tyyppi,
          })),
      );

      const profileIds = new Set(
        [...toimenkuvat, ...koulutukset, ...toiminnot].flatMap((group) =>
          ((group.data ?? []) as { id?: string }[]).map((item) => item.id),
        ),
      );
      setKuvaukset(
        removeDuplicatesByKey(
          [
            // The backend ignores descriptions of entries removed from the profile
            ...storeKuvaukset.filter((k) => profileIds.has(k.id)),
            ...importKuvauksetFromProfile(mappedSelectedCompetences, 'TOIMENKUVA', toimenkuvat),
            ...importKuvauksetFromProfile(mappedSelectedCompetences, 'KOULUTUS', koulutukset),
            ...importKuvauksetFromProfile(mappedSelectedCompetences, 'TOIMINTO', toiminnot),
            ...importKuvauksetFromProfile(mappedSelectedCompetences, 'MUU_OSAAMINEN', muutOsaamiset),
          ],
          (k) => k.id + k.tyyppi,
        ),
      );

      const importedInterests = kiinnostukset
        .filter((kiinnostus) =>
          mappedSelectedCompetences.some((msc) => msc.tyyppi === 'KIINNOSTUS' && msc.id.includes(kiinnostus.uri)),
        )
        .map((k) => ({
          id: k.uri,
          nimi: k.nimi,
          kuvaus: k.kuvaus,
          tyyppi: 'KIINNOSTUS' as OsaaminenLahdeTyyppi,
        }));

      const currentAndImportedSkills = [
        ...osaamiset
          .filter((osaaminen) => {
            return mappedSelectedCompetences.some((msc) => {
              if (msc.tyyppi === 'MUU_OSAAMINEN') {
                return msc.id.includes(osaaminen.osaaminen.uri) && osaaminen.lahde.tyyppi === 'MUU_OSAAMINEN';
              } else if (osaaminen.lahde.id) {
                return msc.id.includes(osaaminen.lahde.id) && msc.tyyppi === osaaminen.lahde.tyyppi;
              }
              return false;
            });
          })
          .map((skill) => ({
            id: skill.osaaminen.uri,
            nimi: skill.osaaminen.nimi,
            kuvaus: skill.osaaminen.kuvaus,
            tyyppi: skill.lahde.tyyppi,
          })),
        ...storeOsaamiset,
      ];

      // Count occurrences for each id
      const occurrences = currentAndImportedSkills.reduce(
        (acc, item) => {
          acc[item.id] = (acc[item.id] || 0) + 1;
          return acc;
        },
        {} as Record<string, number>,
      );

      // Remove duplicates and sort by occurrence count
      const filtered = removeDuplicatesByKey(currentAndImportedSkills, (item) => item.id + item.tyyppi).sort(
        (a, b) => occurrences[b.id] - occurrences[a.id],
      );

      setOsaamiset(filtered);

      if (
        mappedSelectedCompetences.some((o) => o.tyyppi === 'MUU_OSAAMINEN' && o.id.length === 0) &&
        hasLocalizedText(muutOsaamisetVapaateksti)
      ) {
        setOsaamisetVapaateksti(muutOsaamisetVapaateksti);
      }

      const importKiinnostuksetVapaateksti =
        mappedSelectedCompetences.some((o) => o.tyyppi === 'KIINNOSTUS' && o.id.length === 0) &&
        hasLocalizedText(kiinnostuksetVapaateksti);
      if (importedInterests.length > 0 || importKiinnostuksetVapaateksti) {
        globalThis._paq?.push(['trackEvent', 'yksilo.Kartoitustyökalut', 'Klikkaus', 'Profiilista tuonti']);
        setKiinnostukset(removeDuplicatesByKey([...storeKiinnostukset, ...importedInterests], (k) => k.id));
      }
      if (importKiinnostuksetVapaateksti) {
        setKiinnostuksetVapaateksti(kiinnostuksetVapaateksti);
      }

      toast.success(t('tool.my-own-data.competences.import.success-toast'));
      onImportSuccess?.();
    } catch (_error) {
      toast.error(t('tool.my-own-data.competences.import.failure-toast'));
    }
  }, [
    kiinnostukset,
    kiinnostuksetVapaateksti,
    muutOsaamisetVapaateksti,
    onImportSuccess,
    osaamiset,
    setOsaamiset,
    setOsaamisetVapaateksti,
    setKiinnostukset,
    setKiinnostuksetVapaateksti,
    setKuvaukset,
    storeOsaamiset,
    storeKiinnostukset,
    storeKuvaukset,
    t,
    importKuvauksetFromProfile,
    toimenkuvat,
    koulutukset,
    muutOsaamiset,
    toiminnot,
  ]);

  // Memoized render function for dialog content to avoid "component during render" lint warning
  const renderFilterContent = React.useCallback(
    () => <StatefulCompetenceImportFilters onFiltersChange={handleFiltersChange} data={filterData} />,
    [filterData, handleFiltersChange],
  );

  const hasCompentencesToImport = React.useMemo(() => {
    return (
      Object.values(filterData).some((competenceGroup) => competenceGroup?.length > 0) ||
      hasLocalizedText(filterData.muutOsaamisetVapaateksti ?? {}) ||
      hasLocalizedText(filterData.kiinnostuksetVapaateksti ?? {})
    );
  }, [filterData]);

  const showImportDialog = React.useCallback(() => {
    if (hasCompentencesToImport) {
      showDialog({
        title: t('tool.my-own-data.competences.import.confirm-title'),
        description: t('tool.my-own-data.competences.import.confirm-description'),
        onConfirm: onCompetenceImportConfirm,
        confirmText: t('tool.my-own-data.competences.import.confirm-button'),
        cancelText: t('common:cancel'),
        content: renderFilterContent,
        variant: 'normal',
        testId: 'competence-import-dialog',
      });
    } else {
      showDialog({
        title: t('tool.my-own-data.competences.import.no-data-title'),
        description: t('tool.my-own-data.competences.import.no-data-description'),
        confirmText: t('close'),
        hideSecondaryButton: true,
        variant: 'normal',
        testId: 'competence-import-no-data-dialog',
      });
    }
  }, [hasCompentencesToImport, onCompetenceImportConfirm, renderFilterContent, showDialog, t]);

  // The dialog keeps the handlers it opened with, so it opens only after the loader has fetched the current profile
  const revalidator = useRevalidator();
  const openWhenRevalidated = React.useRef(false);
  React.useEffect(() => {
    if (openWhenRevalidated.current && revalidator.state === 'idle') {
      openWhenRevalidated.current = false;
      showImportDialog();
    }
  }, [revalidator.state, showImportDialog]);

  const revalidateAndShowImportDialog = React.useCallback(() => {
    openWhenRevalidated.current = true;
    return revalidator.revalidate();
  }, [revalidator]);

  return (
    <Button
      data-testid="competence-import-button"
      ariaHaspopup="dialog"
      className="w-fit"
      label={t('tool.my-own-data.competences.import.import-button')}
      disabled={!isLoggedIn || revalidator.state === 'loading'}
      variant="gray"
      size="sm"
      onClick={() => {
        guardedAction(revalidateAndShowImportDialog)();
      }}
    />
  );
};

/**
 * Wrapper component that manages its own filter state internally.
 * Reports filter changes via callback so parent can access current selection on confirm.
 */
const StatefulCompetenceImportFilters = ({
  onFiltersChange,
  data,
}: {
  onFiltersChange: (selectedFilters: FiltersType) => void;
  data: FilterData;
}) => {
  const { selectedFilters, setSelectedFilters, filterKeys } = useInitializeFilters(
    {
      TOIMENKUVA: [],
      KOULUTUS: [],
      TOIMINTO: [],
      MUU_OSAAMINEN: [],
      KIINNOSTUS: [],
    },
    data,
  );

  // Wrap setSelectedFilters to also report changes to parent
  const handleSetSelectedFilters = React.useCallback(
    (newFilters: FiltersType) => {
      setSelectedFilters(newFilters);
      onFiltersChange(newFilters);
    },
    [setSelectedFilters, onFiltersChange],
  );

  // Report initial filters on mount
  React.useEffect(() => {
    onFiltersChange(selectedFilters);
    // We only want to report the initial filters on mount, not on every change, so we disable exhaustive-deps here.
    // oxlint-disable-next-line eslint-plugin-react-hooks/exhaustive-deps
  }, []);

  return (
    <CompetenceFilters
      filterKeys={filterKeys}
      selectedFilters={selectedFilters}
      setSelectedFilters={handleSetSelectedFilters}
    />
  );
};
