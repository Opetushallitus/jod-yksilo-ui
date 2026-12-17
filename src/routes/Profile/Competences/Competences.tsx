import type { TFunction } from 'i18next';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { useLoaderData } from 'react-router';

import { Button, MainLayout, Modal, useMediaQueries } from '@jod/design-system';

import { client } from '@/api/client';
import { withYksiloContext } from '@/auth';
import { Breadcrumb } from '@/components';
import { InfoBox } from '@/components/InfoBox/InfoBox';
import { FilterButton } from '@/components/MobileFilterButton/MobileFilterButton';
import { useInitializeFilters } from '@/hooks/useInitializeFilters';
import { useSessionGuardedAction } from '@/hooks/useSessionGuardedAction';
import type { LangCode } from '@/i18n/config';
import { Filters } from '@/routes/Profile/Competences/Filters';
import { GroupByAlphabet } from '@/routes/Profile/Competences/GroupByAlphabet';
import { GroupBySource } from '@/routes/Profile/Competences/GroupBySource';
import { HydrateFallback } from '@/routes/Root/HydrateFallback';
import { sortByProperty } from '@/utils';

import { ProfileNavigationList, ProfileSectionTitle } from '../components';
import { FreeFormTextInputBlock } from '../components/FreeFormTextInputBlock';
import { ToolCard } from '../components/ToolCard';
import { type CompetenceSourceType, GROUP_BY_ALPHABET, GROUP_BY_SOURCE } from './constants';
import loader from './loader';
import type { CompetencesLoaderData } from './loader';

const Competences = () => {
  const { osaamiset, toimenkuvat, koulutukset, toiminnot, muutOsaamiset, muutOsaamisetVapaateksti } =
    useLoaderData<CompetencesLoaderData>();
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const title = t('profile.competences.title');
  const [groupBy, setGroupBy] = React.useState<string>(GROUP_BY_SOURCE);
  const locale = language as LangCode;
  const [showFilters, setShowFilters] = React.useState(false);
  const { lg } = useMediaQueries();
  const guardedAction = useSessionGuardedAction();

  const { selectedFilters, setSelectedFilters, filterKeys } = useInitializeFilters(
    {
      TOIMENKUVA: [],
      KOULUTUS: [],
      TOIMINTO: [],
      MUU_OSAAMINEN: [],
    },
    {
      toimenkuvat,
      koulutukset,
      toiminnot,
      muutOsaamiset,
      muutOsaamisetVapaateksti,
    },
  );

  // Determines if osaamiset from a specific source should be visible. Id is the id of the source (eg. koulutus or toimenkuva).
  // Muu osaaminen doesn't have any sources, so they'll show up if any are marked as checked.
  const isOsaaminenVisible = React.useCallback(
    (type: CompetenceSourceType, id?: string): boolean => {
      return type === 'MUU_OSAAMINEN'
        ? selectedFilters.MUU_OSAAMINEN.some((item) => item.checked)
        : (selectedFilters[type]?.find((item) => (id ? item.value.includes(id) : false))?.checked ?? false);
    },
    [selectedFilters],
  );

  const sortedOsaamiset = React.useMemo(
    () => [...osaamiset].sort(sortByProperty(`osaaminen.nimi.${locale}`)),
    [osaamiset, locale],
  );

  const osaamisetTotal = React.useMemo(() => new Set(osaamiset.map((o) => o.osaaminen.uri)).size, [osaamiset]);

  return (
    <MainLayout
      breadcrumbComponent={<Breadcrumb />}
      navChildren={
        <div className="flex flex-col gap-5">
          <ProfileNavigationList />
          <Filters
            filterKeys={filterKeys}
            groupBy={groupBy}
            selectedFilters={selectedFilters}
            setGroupBy={setGroupBy}
            setSelectedFilters={setSelectedFilters}
          />
          <ToolCard testId="competences-go-to-tool" />
        </div>
      }
      testId="competences-page"
    >
      <div className="px-5 sm:px-6 lg:pr-0 lg:pl-6">
        {!lg && (
          <div className="mb-6">
            <ProfileNavigationList collapsed />
          </div>
        )}
        <title>{title}</title>
        <ProfileSectionTitle type="OSAAMISENI" title={title} />
        <p className="mb-5 text-body-lg-mobile sm:text-body-lg">{t('profile.competences.description')}</p>
        <InfoBox text={t('profile.competences.info')} />
        <div
          className="sm:max-w-md mb-8 flex items-center gap-5 rounded-md bg-white px-6 py-5 text-accent"
          data-testid="competences-added-competences"
        >
          <span className="text-heading-2">{t('profile.summary.added-competences')}</span>
          <span className="font-semibold text-[1.75rem]" data-testid="competences-added-competences-total">
            {osaamisetTotal}
          </span>
        </div>
        <div>
          {!lg && (
            <Modal
              name={t('filters')}
              open={showFilters}
              onClose={() => setShowFilters(false)}
              content={
                <div className="px-5 md:px-9">
                  <Filters
                    filterKeys={filterKeys}
                    groupBy={groupBy}
                    selectedFilters={selectedFilters}
                    setGroupBy={setGroupBy}
                    setSelectedFilters={setSelectedFilters}
                  />
                </div>
              }
              footer={
                <div className="flex flex-1 flex-row justify-end gap-4">
                  <Button
                    variant="white"
                    label={t('close')}
                    onClick={() => setShowFilters(false)}
                    className="whitespace-nowrap"
                    testId="competences-close-filters"
                  />
                </div>
              }
              testId="competences-filters-modal"
            />
          )}
          {groupBy === GROUP_BY_SOURCE && (
            <GroupBySource
              filters={selectedFilters}
              filterKeys={filterKeys}
              locale={locale}
              osaamiset={sortedOsaamiset}
              isOsaaminenVisible={isOsaaminenVisible}
              mobileFilterOpenerComponent={
                <FilterButton
                  onClick={() => setShowFilters(true)}
                  label={t('profile.competences.show-filters')}
                  hideAfterBreakpoint="lg"
                />
              }
              data-testid="competences-group-by-source"
            />
          )}
          {groupBy === GROUP_BY_ALPHABET && (
            <GroupByAlphabet
              filters={selectedFilters}
              filterKeys={filterKeys}
              locale={locale}
              osaamiset={osaamiset}
              isOsaaminenVisible={isOsaaminenVisible}
              mobileFilterOpenerComponent={
                <FilterButton onClick={() => setShowFilters(true)} label={t('profile.competences.show-filters')} />
              }
              data-testid="competences-group-by-alphabet"
            />
          )}
          <div className="mb-7">
            <FreeFormTextInputBlock
              header={t('profile.competences.freeform.header')}
              description={t('profile.competences.freeform.description')}
              placeholder={t('profile.competences.freeform.placeholder')}
              testId="competences-freeform"
              text={muutOsaamisetVapaateksti}
              onChange={async (value) => {
                guardedAction(async () => {
                  await client.PUT('/api/profiili/muu-osaaminen/vapaateksti', {
                    body: value,
                  });
                })();
              }}
              collapsible
            />
          </div>
        </div>
        {lg ? null : <ToolCard testId="competences-go-to-tool" className="mt-6" />}
      </div>
    </MainLayout>
  );
};

export default Competences;

export const clientLoader = withYksiloContext(loader);

export { HydrateFallback };

export const handle = { title: (t: TFunction) => t('profile.competences.title') };
