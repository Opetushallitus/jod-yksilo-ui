import React from 'react';
import { useTranslation } from 'react-i18next';
import { useLoaderData } from 'react-router';
import { useShallow } from 'zustand/shallow';

import { ScrollHeading, useMediaQueries } from '@jod/design-system';

import { CompareCompetencesTable } from '@/components/CompareTable/CompareCompetencesTable';
import { CounselingCard } from '@/components/CounselingCard/CounselingCard';
import { EducationJakaumaList } from '@/components/JakaumaList/JakaumaList';
import { OpenEducationsCard } from '@/components/OpenEducationsCard/OpenEducationsCard';
import OpportunityDetails, { type OpportunityDetailsSection } from '@/components/OpportunityDetails/OpportunityDetails';
import { RateContent } from '@/components/RateContent/RateContent';
import { RelatedOpportunities } from '@/components/RelatedOpportunities/RelatedOpportunities';
import { useEnvironment } from '@/hooks/useEnvironment';
import type { LoaderData } from '@/routes/EducationOpportunity/loader';
import type { JakaumaKey } from '@/routes/types';
import { useIsLoggedIn } from '@/stores/useSessionManagerStore';
import { useToolStore } from '@/stores/useToolStore';
import { getLocalizedText, normalizeMultilineText } from '@/utils';
import { isFeatureEnabled } from '@/utils/features';

import { OpintopolkuKoulutusList } from './OpintopolkuKoulutusList';
import { getDurationText } from './utils';

const JAKAUMAT_ORDER_RANK = new Map(
  ['kunta', 'koulutusala', 'aika', 'opetustapa', 'maksullisuus', 'maakunta'].map((key, i) => [key, i]),
);

const sortJakaumatByOrderRank = (a: JakaumaKey, b: JakaumaKey) => {
  const ra = JAKAUMAT_ORDER_RANK.get(a) ?? Infinity;
  const rb = JAKAUMAT_ORDER_RANK.get(b) ?? Infinity;
  return ra - rb;
};

const EducationOpportunity = () => {
  const { jakaumat, koulutusmahdollisuus, osaamiset, profiiliKiinnostuksetUris, kohtaantoOpportunities } =
    useLoaderData<LoaderData>();
  const isLoggedIn = useIsLoggedIn();
  const { kuvaus, kesto, koulutukset, aktiivinen } = koulutusmahdollisuus;
  const { sm, lg } = useMediaQueries();
  const { t } = useTranslation();
  const { isPrd } = useEnvironment();
  const kartoitetutKiinnostuksetUris = useToolStore(
    useShallow((state) =>
      state.kiinnostukset.filter((k) => k.tyyppi === 'KARTOITETTU').map((osaaminen) => osaaminen.id),
    ),
  );

  const competencesTableData = React.useMemo(
    () =>
      osaamiset.map((competence) => ({
        ...competence,
        profiili:
          kartoitetutKiinnostuksetUris.includes(competence.uri) || profiiliKiinnostuksetUris.includes(competence.uri),
        esiintyvyys: koulutusmahdollisuus.jakaumat?.osaaminen?.arvot.find((arvo) => arvo.arvo === competence.uri)
          ?.osuus,
      })),
    [osaamiset, kartoitetutKiinnostuksetUris, profiiliKiinnostuksetUris, koulutusmahdollisuus.jakaumat],
  );

  const durationText = getDurationText(kesto);

  const sections: OpportunityDetailsSection[] = [
    {
      navTitle: t('description'),
      showAiInfoInTitle: true,
      showDivider: false,
      content: (
        <p className="font-arial text-body-md whitespace-pre-line">
          {normalizeMultilineText(getLocalizedText(kuvaus))}
        </p>
      ),
    },
    ...(durationText
      ? [
          {
            navTitle: t('duration'),
            showDivider: false,
            content: <p className="font-arial text-body-md">{durationText}</p>,
          } as OpportunityDetailsSection,
        ]
      : []),
    {
      navTitle: t('job-opportunity.competences.title'),
      showAiInfoInTitle: true,
      showDivider: false,
      content: (
        <div className="flex grow flex-col gap-6">
          <span className="font-arial">{t('education-opportunity.competences.description')}</span>
          <CompareCompetencesTable rows={competencesTableData} mode="kiinnostus" />

          <div className="border-b border-border-gray"></div>

          {!lg && (
            <div className="mt-3">
              <RateContent
                variant={koulutusmahdollisuus.tyyppi === 'TUTKINTO' ? 'tutkinto' : 'koulutusmahdollisuus'}
                area="Koulutusmahdollisuus"
              />
            </div>
          )}
        </div>
      ),
    },
    {
      navTitle: t('education-opportunity.education-characteristics'),
      headingInContent: true,
      showInDevOnly: false,
      showDivider: sm,
      content: (
        <div className="flex w-full flex-col">
          <div
            className="mb-3 flex flex-col gap-7 bg-white p-6 lg:mb-9"
            data-testid="education-opportunity-statistics-section"
          >
            <ScrollHeading
              title={t('education-opportunity.education-characteristics')}
              heading="h2"
              className="text-heading-2-mobile sm:text-heading-2"
            />
            <div className="grid w-full grow grid-cols-2 gap-6">
              {(Object.keys(jakaumat) as JakaumaKey[])
                .filter((key) => !['osaaminen', 'ammatti', isPrd ? 'kunta' : undefined].includes(key))
                .filter((key) => key !== 'maksullisuus' || isFeatureEnabled('KOULUTUSMAHDOLLISUUS_MAKSULLISUUS'))
                .sort(sortJakaumatByOrderRank)
                .map((key) => (
                  <EducationJakaumaList key={key} name={key} />
                ))}
            </div>
          </div>
        </div>
      ),
    },
    {
      navTitle: t('education-opportunity.open-educations'),
      showDivider: false,
      navTitleHidden: true,
      content: (
        <div className="mb-3 flex w-full flex-col" data-testid="education-opportunity-opintopolku-section">
          <OpenEducationsCard searchTerm={getLocalizedText(koulutusmahdollisuus.otsikko)} />
          <OpintopolkuKoulutusList koulutukset={koulutukset} />

          <div className="mt-8 border-b border-border-gray"></div>
          {!lg && (
            <>
              <div className="my-8">
                <CounselingCard />
              </div>
              <div className="border-b border-border-gray"></div>
            </>
          )}
        </div>
      ),
    },
    ...(kohtaantoOpportunities
      ? [
          {
            navTitle: t('related-opportunities.title'),
            showDivider: false,
            content: (
              <RelatedOpportunities
                key={koulutusmahdollisuus.id}
                samankaltaiset={kohtaantoOpportunities}
                tyyppi="KOULUTUSMAHDOLLISUUS"
              />
            ),
          },
        ]
      : []),
  ];

  return (
    <OpportunityDetails
      data={koulutusmahdollisuus}
      isActiveOpportunity={aktiivinen}
      isLoggedIn={isLoggedIn}
      mahdollisuusTyyppi="KOULUTUSMAHDOLLISUUS"
      sections={sections}
      showAiInfoInTitle
    />
  );
};

export default EducationOpportunity;
