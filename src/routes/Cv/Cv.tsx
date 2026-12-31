import React from 'react';
import { useTranslation } from 'react-i18next';
import type { LoaderFunctionArgs } from 'react-router';
import { useLoaderData } from 'react-router';

import {
  Accordion,
  ActionButton,
  Button,
  IconHeading,
  MainLayout,
  type MenuSection,
  PageNavigation,
  ScrollHeading,
  Tag,
  useMediaQueries,
} from '@jod/design-system';
import { JodArrowRight, JodInfo, JodPrint, JodUser } from '@jod/design-system/icons';

import { ExperienceTable, OpportunityCard } from '@/components';
import { useArrowKeyControls } from '@/hooks/useArrowKeyControls';
import { HydrateFallback } from '@/routes/Root/HydrateFallback';
import NoMatch from '@/routes/Root/NoMatch';
import { getLocalizedText, hyphenize } from '@/utils';
import { isFeatureEnabled } from '@/utils/features';
import { getLinkTo } from '@/utils/routeUtils';

import { getTypeSlug } from '../Profile/utils';
import { getMahdollisuusAlityyppi } from '../Tool/utils';
import type { TypedMahdollisuus } from '../types';
import { ContentSection } from './ContentSection';
import loader from './loader';
import type { CvLoaderData } from './loader';

const BasicInfoDetail = ({ data, title }: { data?: string | number; title: string }) =>
  data ? (
    <div className="flex flex-wrap">
      <dt className="after:mr-2 after:content-[':']">{title}</dt>
      <dd className="text-primary-1-dark-2">{`${data}`}</dd>
    </div>
  ) : null;

const getCvSectionAnchorId = (title: string) => `cv-heading-${hyphenize(title)}`;

const Cv = () => {
  const { t, i18n } = useTranslation();
  const { lg } = useMediaQueries();
  const [isPrinting, setIsPrinting] = React.useState(false);

  React.useEffect(() => {
    const handleBeforePrint = () => setIsPrinting(true);
    const handleAfterPrint = () => setIsPrinting(false);
    window.addEventListener('beforeprint', handleBeforePrint);
    window.addEventListener('afterprint', handleAfterPrint);
    return () => {
      window.removeEventListener('beforeprint', handleBeforePrint);
      window.removeEventListener('afterprint', handleAfterPrint);
    };
  }, []);

  const {
    ammattiryhmaNimet,
    data,
    firstSuosikkiId,
    firstTavoiteId,
    kiinnostavatAmmatit,
    kiinnostavatOsaamiset,
    kiinnostuksetVapaateksti,
    kotikunta,
    koulutusSuosikit,
    koulutusTableRows,
    muuOsaaminen,
    muuOsaaminenVapaateksti,
    tavoitteet,
    teematTableRows,
    tyopaikkaSuosikit,
    tyopaikkaTableRows,
    voimassaAsti,
  } = useLoaderData<CvLoaderData>();
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

  const personName = React.useMemo(() => {
    if (data?.etunimi ?? data?.sukunimi) {
      return `${data?.etunimi ?? ''} ${data?.sukunimi ?? ''}`.trim();
    } else {
      return undefined;
    }
  }, [data?.etunimi, data?.sukunimi]);

  const hasAnyBasicInfo = Boolean(personName || data?.syntymavuosi || data?.email || kotikunta);
  const hasAnyOsaaminen = Boolean(
    data?.tyopaikat?.length ||
    data?.koulutusKokonaisuudet?.length ||
    data?.teemat?.length ||
    muuOsaaminen?.length ||
    getLocalizedText(muuOsaaminenVapaateksti),
  );
  const hasAnyKiinnostukset = Boolean(
    kiinnostavatOsaamiset?.length || kiinnostavatAmmatit?.length || getLocalizedText(kiinnostuksetVapaateksti),
  );
  const hasAnySuosikit = Boolean(tyopaikkaSuosikit?.length || koulutusSuosikit?.length);
  const hasAnyTavoitteet = Boolean(tavoitteet && tavoitteet.length > 0);

  const availableMenuItemLabels = React.useMemo(
    () =>
      [
        hasAnyBasicInfo ? t('cv.basic-info.title') : null,
        hasAnyOsaaminen ? t('cv.competence.title') : null,
        hasAnyKiinnostukset ? t('cv.interests.title') : null,
        hasAnySuosikit ? t('cv.favorites.title') : null,
        hasAnyTavoitteet ? t('cv.goals.title') : null,
      ].filter(Boolean) as string[],
    [hasAnyBasicInfo, hasAnyOsaaminen, hasAnyKiinnostukset, hasAnySuosikit, hasAnyTavoitteet, t],
  );

  const menuSection: MenuSection = React.useMemo(
    () => ({
      title: t('on-this-page'),
      linkItems: availableMenuItemLabels.map((label) => ({
        label,
        linkComponent: getLinkTo(`#${getCvSectionAnchorId(label)}`, { useAnchor: true }),
      })),
    }),
    [availableMenuItemLabels, t],
  );
  const title = t('cv.title');

  const printButton = (
    <ActionButton
      label={t('common:print')}
      icon={<JodPrint className="text-accent" />}
      onClick={() => {
        if (isPrinting) {
          return;
        }
        setIsPrinting(true);
        setTimeout(() => {
          globalThis.print();
        });
      }}
    />
  );
  const osaamispolkuBox = (
    <div className="mx-5 flex flex-col gap-5 rounded-lg bg-primary-1-dark-2 p-6 sm:mx-6 lg:mx-0 print:hidden">
      <div className="mr-2 text-heading-2 text-white">{t('common:osaamispolku')}</div>
      <p className="text-body-lg text-white">{t('cv.osaamispolku-description')}</p>
      <div className="mt-4">
        <Button
          label={t('cv.move-to-service')}
          variant="white"
          size="lg"
          linkComponent={getLinkTo(`/${i18n.language}`)}
          iconSide="right"
          testId="go-to-osaamispolku-button"
          icon={<JodArrowRight />}
        />
      </div>
    </div>
  );

  const renderOpportunityCard = (mahdollisuus: TypedMahdollisuus) => (
    <OpportunityCard
      collapsible
      initiallyCollapsed={!isPrinting && mahdollisuus.id !== firstSuosikkiId}
      key={mahdollisuus.id}
      hideFavorite
      description={getLocalizedText(mahdollisuus.tiivistelma)}
      to={`/${i18n.language}/${getTypeSlug(mahdollisuus.mahdollisuusTyyppi)}/${mahdollisuus.id}`}
      ammattiryhma={mahdollisuus?.ammattiryhma}
      ammattiryhmaNimet={ammattiryhmaNimet}
      name={getLocalizedText(mahdollisuus.otsikko)}
      mahdollisuusTyyppi={mahdollisuus.mahdollisuusTyyppi}
      mahdollisuusAlityyppi={getMahdollisuusAlityyppi(mahdollisuus)}
      kesto={mahdollisuus.kesto}
      yleisinKoulutusala={mahdollisuus.yleisinKoulutusala}
      isActiveOpportunity={mahdollisuus.aktiivinen}
    />
  );

  const { ref: muuOsaaminenRef, handleKeyDown: onMuuOsaaminenKeyDown } = useArrowKeyControls(muuOsaaminen);
  const { ref: kiinnostavatAmmatitRef, handleKeyDown: onKiinnostavatAmmatitKeyDown } =
    useArrowKeyControls(kiinnostavatAmmatit);
  const { ref: kiinnostavatOsaamisetRef, handleKeyDown: onKiinnostavatOsaamisetKeyDown } =
    useArrowKeyControls(kiinnostavatOsaamiset);

  return (
    <MainLayout
      hideBreadcrumb
      breadcrumbComponent={null}
      navChildren={
        <div className="flex flex-col gap-5">
          {menuSection.linkItems.length > 0 && <PageNavigation menuSection={menuSection} activeIndicator="dot" />}
          {osaamispolkuBox}
        </div>
      }
    >
      <title>{title}</title>
      <div className="px-5 sm:px-6 lg:pr-0 lg:pl-6">
        <IconHeading icon={<JodUser />} title={title} testId="cv-title" />

        {!lg && <div className="mb-6 print:hidden">{printButton}</div>}

        {!lg && menuSection.linkItems.length > 0 && (
          <div className="mb-8 print:hidden">
            <PageNavigation menuSection={menuSection} collapsed />
          </div>
        )}
      </div>

      {/* Basic info box */}
      {hasAnyBasicInfo && (
        <div className="px-5 sm:px-6 lg:pr-0 lg:pl-6">
          <ScrollHeading
            id={getCvSectionAnchorId(t('cv.basic-info.title'))}
            title={t('cv.basic-info.title')}
            heading="h2"
            className="size-0 text-[0px] text-transparent"
          />
          <div className="mb-6 flex flex-row rounded-md bg-bg-gray-2 p-5">
            <div className="shrink items-start pr-5">
              <JodInfo className="text-primary-1-dark-2" />
            </div>
            <dl className="flex flex-col flex-wrap text-heading-4-mobile sm:text-heading-4">
              <BasicInfoDetail data={personName} title={t('cv.basic-info.person')} />
              <BasicInfoDetail data={data?.syntymavuosi} title={t('cv.basic-info.birthyear')} />
              <BasicInfoDetail data={data?.email} title={t('cv.basic-info.email')} />
              <BasicInfoDetail data={kotikunta} title={t('cv.basic-info.home-city')} />
            </dl>
          </div>
        </div>
      )}

      {/* Ingress */}
      {lg && (
        <div className="mb-6 pl-6 text-body-lg-mobile sm:text-body-lg">{t('cv.ingress', { date: voimassaAsti })}</div>
      )}

      {/* Action bar */}
      {lg && !!globalThis.print && <div className="mb-8 flex items-center justify-end print:hidden">{printButton}</div>}

      {/* Osaaminen */}
      {hasAnyOsaaminen && (
        <ContentSection title={t('cv.competence.title')}>
          <div className="mb-6 px-5 font-arial text-body-md-mobile sm:px-6 sm:text-body-md lg:pr-0 lg:pl-6">
            {t('cv.competence.description')}
          </div>

          {/* Työpaikat */}
          {data?.tyopaikat && data.tyopaikat.length > 0 && (
            <div className="mb-8 break-after-page">
              <h3 className="mb-5 px-5 text-heading-3-mobile sm:px-6 sm:text-heading-3 lg:pr-0 lg:pl-6">
                {t('cv.competence.work')}
              </h3>
              <div>
                <ExperienceTable
                  rows={tyopaikkaTableRows}
                  isPrinting={isPrinting}
                  mainColumnHeader={t('work-history.workplace-or-job-description')}
                  ariaLabel={t('cv.competence.work')}
                />
              </div>
            </div>
          )}

          {/* Koulutukset */}
          {data?.koulutusKokonaisuudet && data.koulutusKokonaisuudet.length > 0 && (
            <div className="mb-8 break-after-page">
              <h3 className="mb-5 px-5 text-heading-3-mobile sm:px-6 sm:text-heading-3 lg:pr-0 lg:pl-6">
                {t('cv.competence.education')}
              </h3>
              <div>
                <ExperienceTable
                  rows={koulutusTableRows}
                  isPrinting={isPrinting}
                  mainColumnHeader={t('education-history.education-provider-or-education')}
                  ariaLabel={t('cv.competence.education')}
                />
              </div>
            </div>
          )}

          {/* Vapaa-ajan teemat */}
          {data?.teemat && data.teemat.length > 0 && (
            <div className="mb-8 break-after-page">
              <h3 className="mb-5 px-5 text-heading-3-mobile sm:px-6 sm:text-heading-3 lg:pr-0 lg:pl-6">
                {t('cv.competence.activities')}
              </h3>
              <div>
                <ExperienceTable
                  rows={teematTableRows}
                  isPrinting={isPrinting}
                  mainColumnHeader={t('free-time-activities.theme-or-activity')}
                  ariaLabel={t('cv.competence.activities')}
                />
              </div>
            </div>
          )}

          {/* Muu osaaminen */}
          {((Array.isArray(data?.muuOsaaminen?.muuOsaaminen) && data?.muuOsaaminen?.muuOsaaminen.length > 0) ||
            data?.muuOsaaminen?.vapaateksti) && (
            <div className="break-after-page px-5 sm:px-6 lg:pr-0 lg:pl-6">
              <h3 className="mb-5 text-heading-2">{t('cv.competence.something-else')}</h3>
              <div className="mb-5 border-b-2 border-border-gray pb-3">{t('cv.competence.title')}</div>
              <div className="mb-8">
                <ul className="flex flex-row flex-wrap gap-3" ref={muuOsaaminenRef} onKeyDown={onMuuOsaaminenKeyDown}>
                  {muuOsaaminen.map((osaaminen) => (
                    <li key={osaaminen.uri} className="max-w-full">
                      <Tag label={getLocalizedText(osaaminen.nimi)} variant="presentation" sourceType="jotain-muuta" />
                    </li>
                  ))}
                </ul>
              </div>

              {getLocalizedText(muuOsaaminenVapaateksti) && (
                <div className="mb-8">
                  <h4 className="mb-4 text-heading-3-mobile sm:text-heading-3">
                    {t('cv.competence.something-else-freetext')}
                  </h4>
                  <p className="font-arial text-body-md-mobile sm:text-body-md">
                    {getLocalizedText(muuOsaaminenVapaateksti)}
                  </p>
                </div>
              )}
            </div>
          )}
        </ContentSection>
      )}

      {/* Kiinnostukset */}
      {hasAnyKiinnostukset && (
        <ContentSection title={t('cv.interests.title')} isPrinting={isPrinting} className="break-before-page">
          <div className="px-5 sm:px-6 lg:pr-0 lg:pl-6">
            <p className="mb-8 font-arial text-body-md-mobile sm:text-body-md">{t('cv.interests.description')}</p>

            {kiinnostavatOsaamiset && kiinnostavatOsaamiset.length > 0 && (
              <>
                <h3 className="mb-5 text-heading-3-mobile sm:text-heading-3">{t('cv.interests.competences')}</h3>
                <div className="mb-8">
                  <ul
                    className="flex flex-row flex-wrap gap-3"
                    ref={kiinnostavatOsaamisetRef}
                    onKeyDown={onKiinnostavatOsaamisetKeyDown}
                  >
                    {kiinnostavatOsaamiset?.map((osaaminen) => (
                      <li key={osaaminen.uri} className="max-w-full">
                        <Tag label={getLocalizedText(osaaminen.nimi)} variant="presentation" sourceType="kiinnostus" />
                      </li>
                    ))}
                  </ul>
                </div>
              </>
            )}

            {kiinnostavatAmmatit && kiinnostavatAmmatit.length > 0 && (
              <>
                <h3 className="mb-5 text-heading-3-mobile sm:text-heading-3">{t('cv.interests.occupations')}</h3>
                <div className="mb-8">
                  <ul
                    className="flex flex-row flex-wrap gap-3"
                    ref={kiinnostavatAmmatitRef}
                    onKeyDown={onKiinnostavatAmmatitKeyDown}
                  >
                    {kiinnostavatAmmatit?.map((ammatti) => (
                      <li key={ammatti.uri} className="max-w-full">
                        <Tag label={getLocalizedText(ammatti.nimi)} variant="presentation" sourceType="kiinnostus" />
                      </li>
                    ))}
                  </ul>
                </div>
              </>
            )}

            {getLocalizedText(kiinnostuksetVapaateksti) && (
              <div>
                <h4 className="mb-4 text-heading-3-mobile sm:text-heading-3">{t('cv.interests.freetext')}</h4>
                <p className="font-arial text-body-md-mobile sm:text-body-md">
                  {getLocalizedText(kiinnostuksetVapaateksti)}
                </p>
              </div>
            )}
          </div>
        </ContentSection>
      )}

      {/* Suosikit */}
      {hasAnySuosikit && (
        <ContentSection title={t('cv.favorites.title')} className="my-8 break-before-page">
          <p className="mb-8 px-5 sm:px-6 lg:pr-0 lg:pl-6">{t('cv.favorites.description')}</p>

          {tyopaikkaSuosikit && tyopaikkaSuosikit.length > 0 && (
            <>
              <h3 className="mb-5 px-5 text-heading-3-mobile sm:px-6 sm:text-heading-3 lg:pr-0 lg:pl-6">
                {t('cv.favorites.job-opportunities')}
              </h3>
              <div className="mb-8 flex flex-col gap-4 lg:pl-6">{tyopaikkaSuosikit.map(renderOpportunityCard)}</div>
            </>
          )}

          {koulutusSuosikit && koulutusSuosikit.length > 0 && (
            <>
              <h3 className="mb-5 px-5 text-heading-3-mobile sm:px-6 sm:text-heading-3 lg:pr-0 lg:pl-6">
                {t('cv.favorites.education-opportunities')}
              </h3>
              <div className="flex flex-col gap-4 lg:pl-6">{koulutusSuosikit.map(renderOpportunityCard)}</div>
            </>
          )}
        </ContentSection>
      )}

      {tavoitteet && tavoitteet.length > 0 && (
        <ContentSection title={t('cv.goals.title')} className="my-8 break-before-page">
          <div className="flex flex-col gap-4">
            {tavoitteet.map((tavoite) => {
              const mahdollisuus = tavoitteet.find((tm) => tm.id === tavoite.id)?.tavoiteDetails;
              const summary = (
                <div className="mb-5 font-arial text-body-md text-primary-gray">{getLocalizedText(tavoite.kuvaus)}</div>
              );
              return (
                <React.Fragment key={tavoite.id}>
                  <Accordion
                    title={getLocalizedText(tavoite.tavoite)}
                    ariaLabel={getLocalizedText(tavoite.tavoite)}
                    collapsedContent={summary}
                    initialState={isPrinting || tavoite.id === firstTavoiteId}
                    isOpen={isPrinting || undefined}
                    className="px-5 sm:px-6 lg:pr-0 lg:pl-6"
                  >
                    <div className="-mt-2">{summary}</div>
                    <div className="px-4">
                      {renderOpportunityCard(mahdollisuus!)}

                      {tavoite.suunnitelmat && tavoite.suunnitelmat.length > 0 && (
                        <div className="mt-8">
                          <h2 className="mb-4 text-heading-2-mobile sm:text-heading-2">{t('cv.goals.options')}</h2>
                          {tavoite.suunnitelmat?.map((s, index) => (
                            <div
                              key={s.id}
                              className="sm:text-heading-4-lg py-4 text-heading-4-mobile not-last:border-b-2 not-last:border-border-gray"
                            >
                              <div className="flex items-center">
                                <span className="text-primary-gray after:mr-2 after:content-[':']">
                                  {alphabet[index % alphabet.length]}
                                </span>
                                <span className="text-primary-gray">{getLocalizedText(s.nimi)}</span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </Accordion>
                </React.Fragment>
              );
            })}
          </div>
        </ContentSection>
      )}
      {!lg && osaamispolkuBox}
    </MainLayout>
  );
};

const CvRoute = () => (isFeatureEnabled('JAKOLINKKI') ? <Cv /> : <NoMatch />);

export default CvRoute;

// The flag is read in the browser, so the route always exists and shows the not found page when the flag is off.
export const clientLoader = (args: LoaderFunctionArgs) => (isFeatureEnabled('JAKOLINKKI') ? loader(args) : null);

export { HydrateFallback };
