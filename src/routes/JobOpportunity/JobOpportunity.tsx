import React from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { Link, useLoaderData } from 'react-router';
import { useShallow } from 'zustand/shallow';

import { ScrollHeading } from '@jod/design-system';
import { JodOpenInNew } from '@jod/design-system/icons';

import { components } from '@/api/schema';
import { withYksiloContext } from '@/auth';
import { AiInfo } from '@/components/AiInfo/AiInfo';
import { CompareCompetencesTable } from '@/components/CompareTable/CompareCompetencesTable';
import { CounselingCard } from '@/components/CounselingCard/CounselingCard';
import { JobJakaumaList } from '@/components/JakaumaList/JakaumaList';
import OpportunityDetails, { type OpportunityDetailsSection } from '@/components/OpportunityDetails/OpportunityDetails';
import { RateContent } from '@/components/RateContent/RateContent';
import { RelatedOpportunities } from '@/components/RelatedOpportunities/RelatedOpportunities';
import { TMTCard } from '@/components/TMTCard/TMTCard';
import { usePercentageFormatter } from '@/hooks/usePercentageFormatter';
import Suomi from '@/routes/JobOpportunity/Suomi.tsx';
import { HydrateFallback } from '@/routes/Root/HydrateFallback';
import { useIsLoggedIn } from '@/stores/useSessionManagerStore';
import { useToolStore } from '@/stores/useToolStore';
import { getLocalizedText, getTranslation, hashString, normalizeMultilineText } from '@/utils';
import { getEducationCodesetValues } from '@/utils/codes/codes.ts';
import { getEmploymentOutlookLabel } from '@/utils/employmentOutlook';

import loadClientData from './loader';
import type { LoaderData } from './loader';
import { loader as serverLoader } from './loader.server';

interface Koulutusala {
  title: string;
  osuus: number;
}

interface KoulutusasteTyollisyys {
  title: string;
  osuus: number;
}

export interface MaakuntaTyollisyys {
  code: string;
  osuus: number;
}

const koulutusalaPrefix = 'kansallinenkoulutusluokitus2016koulutusalataso1_';
const koulutusastePrefix = 'kansallinenkoulutusluokitus2016koulutusastetaso1_';

const useTemporaryFixForKoulutusAsteet = true;
/**
 *
 * @param koulutusasteTyollisyydet Array of education level employment data
 * @param educationCodesetValues Array of education codeset values
 * @returns Array of education levels with their corresponding employment share
 */
const getKoulutusAsteet = async (
  koulutusasteTyollisyydet: components['schemas']['KoulutusasteDto'][],
  educationCodesetValues: { code: string; value: string }[],
) => {
  if (useTemporaryFixForKoulutusAsteet) {
    return getKoulutusAsteetTemporaryFix(koulutusasteTyollisyydet, educationCodesetValues);
  }

  return educationCodesetValues.map((ka) => {
    const koodi = ka.code.replace(koulutusastePrefix, '');
    const osuus = koulutusasteTyollisyydet.find((kat) => kat.koulutusasteKoodi === koodi)?.osuus ?? 0;
    return { title: ka.value, osuus };
  });
};

/**
 * Temporary fix for Koulutusasteet
 * Currently ammattitieto contains some unknown education codes which are not present in the official codeset.
 * This function groups such entries under a temporary "unknown" code which is represented by '9'.
 */
const getKoulutusAsteetTemporaryFix = async (
  koulutusasteTyollisyydet: components['schemas']['KoulutusasteDto'][],
  educationCodesetValues: { code: string; value: string }[],
) => {
  const unknownKoulutusasteCode = '9';
  const unknownKoulutusasteTitle = await getEducationCodesetValues([
    `${koulutusastePrefix}${unknownKoulutusasteCode}`,
  ]).then((values) => values[0]?.value ?? '');

  const grouped = new Map<string, KoulutusasteTyollisyys>();

  for (const ka of educationCodesetValues) {
    const koodi = ka.code.replace(koulutusastePrefix, '');
    const osuus = koulutusasteTyollisyydet.find((kat) => kat.koulutusasteKoodi === koodi)?.osuus ?? 0;

    if (osuus === 0) continue;

    const isUnknown = ka.value === ka.code;
    const key = isUnknown ? unknownKoulutusasteCode : koodi;
    const title = isUnknown ? unknownKoulutusasteTitle : ka.value;

    const existing = grouped.get(key);

    grouped.set(key, {
      title,
      osuus: existing ? Number((((existing.osuus ?? 0) * 10 + osuus * 10) / 10).toFixed(1)) : osuus,
    });
  }

  return [...grouped.values()];
};

const JobOpportunityContent = () => {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const formatPercentage = usePercentageFormatter();
  const { tyomahdollisuus, osaamiset, ammattiryhma, profiiliOsaamisetUris, kohtaantoOpportunities } =
    useLoaderData<LoaderData>();
  const isLoggedIn = useIsLoggedIn();
  const kartoitetutOsaamisetUris = useToolStore(
    useShallow((state) => state.osaamiset.map((osaaminen) => osaaminen.id)),
  );
  const competencesTableData = React.useMemo(
    () =>
      osaamiset.map((competence) => ({
        ...competence,
        profiili: kartoitetutOsaamisetUris.includes(competence.uri) || profiiliOsaamisetUris.includes(competence.uri),
        esiintyvyys: tyomahdollisuus.jakaumat?.osaaminen?.arvot.find((arvo) => arvo.arvo === competence.uri)?.osuus,
      })),
    [osaamiset, kartoitetutOsaamisetUris, profiiliOsaamisetUris, tyomahdollisuus.jakaumat],
  );
  const [koulutusalat, setKoulutusalat] = React.useState<Koulutusala[]>([]);
  const [koulutusasteet, setKoulutusasteet] = React.useState<Koulutusala[]>([]);
  const [maakunnat, setMaakunnat] = React.useState<MaakuntaTyollisyys[]>([]);

  React.useEffect(() => {
    const fetchKoulutusalat = async () => {
      if (!tyomahdollisuus.ammattiryhma?.tyollisyysData?.koulutusalaTyollisyydet) {
        return;
      }
      const res = await getEducationCodesetValues(
        tyomahdollisuus.ammattiryhma?.tyollisyysData?.koulutusalaTyollisyydet?.map(
          (ka) => koulutusalaPrefix + ka.koodi,
        ),
      );
      const newKoulutusalat: Koulutusala[] = res.map((ka) => {
        let title = ka.value;
        const koodi = ka.code.replace(koulutusalaPrefix, '');
        const osuus =
          tyomahdollisuus.ammattiryhma?.tyollisyysData?.koulutusalaTyollisyydet?.find((kat) => kat.koodi === koodi)
            ?.osuus ?? 0;
        if (title === koulutusalaPrefix + '-2') {
          title = t('job-opportunity.employment-data.unknown-ala');
        }
        return { title, osuus };
      });

      setKoulutusalat(newKoulutusalat);
    };
    setKoulutusalat([]);
    void fetchKoulutusalat();
  }, [tyomahdollisuus.ammattiryhma?.tyollisyysData?.koulutusalaTyollisyydet, t]);

  React.useEffect(() => {
    const fetchMaakunnat = async () => {
      if (!tyomahdollisuus.ammattiryhma?.tyollisyysData?.maakuntaTyollisyydet) {
        setMaakunnat([]);
        return;
      }
      const promises = tyomahdollisuus.ammattiryhma.tyollisyysData.maakuntaTyollisyydet.map(async (ka) => {
        return { code: ka.maakuntaKoodi ?? '', osuus: ka.osuus ?? 0 };
      });

      const maakuntaTyollisyydet = (await Promise.all(promises)) ?? [];
      setMaakunnat(maakuntaTyollisyydet);
    };
    void fetchMaakunnat();
  }, [language, t, tyomahdollisuus.ammattiryhma?.tyollisyysData?.maakuntaTyollisyydet]);

  React.useEffect(() => {
    const fetchKoulutusasteet = async () => {
      if (!tyomahdollisuus.ammattiryhma?.tyollisyysData?.koulutusasteTyollisyydet) {
        return;
      }
      const res = await getEducationCodesetValues(
        tyomahdollisuus.ammattiryhma?.tyollisyysData?.koulutusasteTyollisyydet?.map(
          (ka) => koulutusastePrefix + ka.koulutusasteKoodi,
        ),
      );
      const newKoulutusasteet: KoulutusasteTyollisyys[] = await getKoulutusAsteet(
        tyomahdollisuus.ammattiryhma?.tyollisyysData?.koulutusasteTyollisyydet ?? [],
        res,
      );
      setKoulutusasteet(newKoulutusasteet);
    };
    setKoulutusasteet([]);
    void fetchKoulutusasteet();
  }, [tyomahdollisuus.ammattiryhma?.tyollisyysData?.koulutusasteTyollisyydet, t]);

  const tyomahdollisuusTehtavat =
    getTranslation(tyomahdollisuus?.tehtavat, language) !== ''
      ? getTranslation(tyomahdollisuus?.tehtavat, language)
          .split('\n')
          .sort((a: string, b: string) => a.localeCompare(b, language))
      : [];

  const kohtaanto = getEmploymentOutlookLabel(tyomahdollisuus?.ammattiryhma?.kohtaanto, t);

  const sections: OpportunityDetailsSection[] = [
    {
      navTitle: t('description'),
      showDivider: false,
      showAiInfoInTitle: true,
      content: (
        <p className="pb-3 font-arial text-body-md whitespace-pre-line">
          {normalizeMultilineText(getLocalizedText(tyomahdollisuus?.kuvaus, language))}
        </p>
      ),
    },
    ...(tyomahdollisuus.aineisto !== 'AMMATTITIETO'
      ? [
          {
            navTitle: t('job-opportunity.most-common-job-tasks.title'),
            showDivider: false,
            showAiInfoInTitle: true,
            content: (
              <ul className="ml-7 list-disc">
                {tyomahdollisuusTehtavat.map((value: string, index: number) => (
                  <li
                    key={`${hashString(value)}-${index}`}
                    className="text-capitalize font-arial text-body-md text-primary-gray"
                  >
                    {value}
                  </li>
                ))}
              </ul>
            ),
          },
        ]
      : []),
    {
      navTitle: t('job-opportunity.competences.title'),
      showAiInfoInTitle: true,
      content: (
        <div className="mb-9 flex grow flex-col gap-6">
          <span className="font-arial">{t('job-opportunity.competences.description')}</span>
          <CompareCompetencesTable rows={competencesTableData} />
          <div className="flex flex-col gap-6 lg:hidden">
            <div className="border-b border-border-gray" />
            <RateContent
              variant={tyomahdollisuus.aineisto === 'TMT' ? 'tyomahdollisuus' : 'ammatti'}
              area="Työmahdollisuus"
            />
          </div>
        </div>
      ),
    },
    {
      navTitle: t('job-opportunity.salary-data.title'),
      headingInContent: true,
      showDivider: false,
      showAiInfoInTitle: false,
      content: (
        <div className="bg-white p-6 font-arial">
          <ScrollHeading
            title={t('job-opportunity.salary-data.title')}
            heading="h2"
            className="items-center font-poppins text-heading-2-mobile sm:text-heading-2"
          />
          <div>
            {t('job-opportunity.monthly-gross-income')}{' '}
            {/* The server does not load the name, so the data is missing only when the opportunity has no group. */}
            {getLocalizedText(ammattiryhma?.nimi, language) ||
              (!tyomahdollisuus.ammattiryhma && t('job-opportunity.missing-data'))}
          </div>

          {tyomahdollisuus?.ammattiryhma ? (
            <>
              <div className="my-6 flex flex-col justify-around gap-4 sm:flex-row sm:gap-9 sm:text-center">
                <div className="flex items-baseline gap-6 sm:flex-col sm:items-center sm:gap-0">
                  <h4 className="shrink-0 font-poppins text-heading-1-mobile text-accent sm:text-heading-1">
                    {tyomahdollisuus?.ammattiryhma?.alinDesiiliPalkka ?? t('job-opportunity.missing-data')} €
                  </h4>
                  <p>{t('job-opportunity.salary-data.lowest-decile')}</p>
                </div>

                <div className="flex items-baseline gap-6 sm:flex-col sm:items-center sm:gap-0">
                  <h4 className="shrink-0 font-poppins text-heading-1-mobile text-accent sm:text-heading-1">
                    {tyomahdollisuus?.ammattiryhma?.mediaaniPalkka ?? t('job-opportunity.missing-data')} €
                  </h4>
                  <p>{t('job-opportunity.salary-data.median')}</p>
                </div>

                <div className="flex items-baseline gap-6 sm:flex-col sm:items-center sm:gap-0">
                  <h4 className="shrink-0 font-poppins text-heading-1-mobile text-accent sm:text-heading-1">
                    {tyomahdollisuus?.ammattiryhma?.ylinDesiiliPalkka ?? t('job-opportunity.missing-data')} €
                  </h4>
                  <p>{t('job-opportunity.salary-data.highest-decile')}</p>
                </div>
              </div>

              <p>{t('job-opportunity.salary-data.description')}</p>
            </>
          ) : (
            <p>{t('job-opportunity.salary-data.not-available')}</p>
          )}
        </div>
      ),
    },
    {
      navTitle: t('job-opportunity.employment-data.title'),
      showDivider: false,
      headingInContent: true,
      showAiInfoInTitle: false,
      content: (
        <div className="bg-white p-6 font-arial">
          <ScrollHeading
            title={t('job-opportunity.employment-data.title')}
            heading="h2"
            className="font-poppins text-heading-2-mobile sm:text-heading-2"
          />

          <p className="mt-3">
            <Trans
              i18nKey="job-opportunity.employment-data.description"
              components={{
                Icon: <JodOpenInNew ariaLabel={t('common:external-link')} />,
                CustomLink: (
                  <Link
                    to={'https://osaamispolku.fi/tietopalvelu'}
                    className="inline-flex items-center text-accent underline"
                    target="_blank"
                  />
                ),
              }}
            />
          </p>

          {tyomahdollisuus?.ammattiryhma ? (
            <div className="lg:gap-12 mt-7 grid grid-cols-1 gap-8 lg:grid-cols-2">
              {/* Row 1: Supply and Demand - Full width */}
              <div className="col-start-1 max-w-full lg:col-span-2">
                <div className="flex w-full flex-col">
                  <h3 className="font-bold font-poppins">{t('job-opportunity.employment-data.supply-and-demand')}</h3>
                  <p className="my-3 max-w-full font-poppins text-heading-2-mobile wrap-break-word text-accent sm:text-heading-2">
                    {kohtaanto}
                  </p>
                  <span className="max-w-full text-secondary-gray">
                    <Trans
                      i18nKey="job-opportunity.employment-data.supply-and-demand-subtitle"
                      components={{
                        Icon: <JodOpenInNew ariaLabel={t('common:external-link')} />,
                        CustomLink: (
                          <Link
                            to={'https://tyomarkkinatori.fi/henkiloasiakkaat'}
                            className="inline-flex items-center text-accent underline"
                            target="_blank"
                          />
                        ),
                      }}
                    />
                  </span>
                </div>
              </div>

              {/* Left Column - Employed + Region */}
              <div className="w-full max-w-full space-y-8 lg:col-span-1">
                {/* Employed amount */}
                <div className="flex w-full flex-col font-poppins">
                  <h3 className="font-bold">{t('job-opportunity.employment-data.employed-title')}</h3>
                  <p className="mt-3 text-heading-1-mobile wrap-break-word text-accent sm:text-heading-1">
                    {tyomahdollisuus?.ammattiryhma?.tyollisyysData?.tyollisetKokoMaa ??
                      t('job-opportunity.missing-data')}
                  </p>
                </div>

                {/* Region */}
                <div className="flex w-full flex-col font-poppins">
                  <Suomi data={maakunnat} />
                </div>
              </div>

              {/* Right Column - Education data */}
              <div className="w-full max-w-full space-y-8 lg:col-span-1">
                {/* Education field */}
                <div className="flex w-full flex-col">
                  <h3 className="font-bold mb-3 font-poppins">
                    {t('job-opportunity.employment-data.employed-by-koulutusala')}
                  </h3>
                  {/* Safari drops list semantics when list-style is none, so the role is needed */}
                  {/* oxlint-disable-next-line jsx_a11y/no-redundant-roles */}
                  <ul className="w-full space-y-2" role="list">
                    {koulutusalat
                      .slice()
                      .sort((a, b) => b.osuus - a.osuus)
                      .filter((ka) => ka.osuus > 0)
                      .map((ka) => (
                        <li key={`${ka.title}-${ka.osuus}`} className="flex w-full items-baseline py-2">
                          <span className="font-semibold min-w-[60px] font-poppins text-heading-3 text-accent">
                            {formatPercentage(ka.osuus)}
                          </span>
                          <span className="ml-3 flex-1 wrap-break-word">{ka.title}</span>
                        </li>
                      ))}
                  </ul>
                </div>

                {/* Education level */}
                <div className="flex w-full flex-col">
                  <h3 className="font-bold mb-3">{t('job-opportunity.employment-data.employed-by-koulutusaste')}</h3>
                  {/* Safari drops list semantics when list-style is none, so the role is needed */}
                  {/* oxlint-disable-next-line jsx_a11y/no-redundant-roles */}
                  <ul className="w-full space-y-2" role="list">
                    {koulutusasteet
                      .slice()
                      .sort((a, b) => b.osuus - a.osuus)
                      .filter((ka) => ka.osuus > 0)
                      .map((ka) => (
                        <li key={`${ka.title}-${ka.osuus}`} className="flex w-full items-baseline py-2">
                          <span className="font-semibold min-w-[60px] font-poppins text-heading-3 text-accent">
                            {formatPercentage(ka.osuus)}
                          </span>
                          <span className="ml-3 flex-1 wrap-break-word">{ka.title}</span>
                        </li>
                      ))}
                  </ul>
                </div>
              </div>
            </div>
          ) : (
            <p>{t('job-opportunity.salary-data.not-available')}</p>
          )}
        </div>
      ),
    },
    {
      navTitle: t('job-opportunity.job-advertisement-characteristics'),
      headingInContent: true,
      content: (
        <div className="flex w-full flex-col">
          <div
            className="mb-7 flex flex-col gap-6 bg-white p-6 lg:mb-9"
            data-testid="job-opportunity-statistics-section"
          >
            <div className="flex items-center gap-4">
              <ScrollHeading
                title={t('job-opportunity.job-advertisement-characteristics')}
                heading="h2"
                className="text-heading-3"
              />
              <AiInfo />
            </div>
            <div className="grid w-full grow grid-cols-2 gap-7">
              <JobJakaumaList name="tyonJatkuvuus" />
              <JobJakaumaList name="tyokieli" />
              <JobJakaumaList name="ajokortti" />
              <JobJakaumaList name="rikosrekisteriote" />
            </div>
            <p className="font-arial text-body-sm text-secondary-gray">{t('job-opportunity.advertisement-range')}</p>
          </div>
        </div>
      ),
    },
    {
      navTitle: t('job-opportunity.open-jobs'),
      navTitleHidden: true,
      content: (
        <div className="mb-9 flex w-full flex-col" data-testid="job-opportunity-tmt-section">
          <TMTCard ammattiryhmaKoodi={ammattiryhma?.koodi} />
          <div className="mt-6 lg:hidden">
            <CounselingCard />
          </div>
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
                key={tyomahdollisuus.id}
                samankaltaiset={kohtaantoOpportunities}
                tyyppi="TYOMAHDOLLISUUS"
              />
            ),
          },
        ]
      : []),
  ];
  return (
    <OpportunityDetails
      data={tyomahdollisuus}
      isActiveOpportunity={tyomahdollisuus.aktiivinen}
      isLoggedIn={isLoggedIn}
      mahdollisuusTyyppi="TYOMAHDOLLISUUS"
      sections={sections}
      showAiInfoInTitle={tyomahdollisuus.aineisto === 'TMT'}
    />
  );
};

// The server has no content for an unknown, inactive or failed id; the client loader then loads the page as it always did.
const JobOpportunity = () => (useLoaderData<LoaderData | null>() ? <JobOpportunityContent /> : <HydrateFallback />);

export default JobOpportunity;

export const clientLoader = Object.assign(withYksiloContext(loadClientData, false), { hydrate: true as const });

export const loader = serverLoader;

export const handle = { type: 'jobOpportunity' };
