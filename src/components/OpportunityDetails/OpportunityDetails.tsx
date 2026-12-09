import React from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router';
import { useShallow } from 'zustand/shallow';

import {
  ActionButton,
  MainLayout,
  type MenuSection,
  PageNavigation,
  ScrollHeading,
  useMediaQueries,
} from '@jod/design-system';
import { JodPrint, JodShare } from '@jod/design-system/icons';

import type { components } from '@/api/schema';
import { AiInfo, Breadcrumb, FavoriteToggle } from '@/components';
import { createLoginDialogFooter } from '@/components/createLoginDialogFooter';
import { useEnvironment } from '@/hooks/useEnvironment';
import { useModal } from '@/hooks/useModal';
import { useSessionGuardedAction } from '@/hooks/useSessionGuardedAction';
import { getMahdollisuusAlityyppi } from '@/routes/Tool/utils';
import type { MahdollisuusAlityyppi, MahdollisuusTyyppi } from '@/routes/types';
import { useIsSessionExpired } from '@/stores/useSessionManagerStore';
import { useToolStore } from '@/stores/useToolStore';
import { getLocalizedText, share } from '@/utils';
import { getLinkTo } from '@/utils/routeUtils';

import { CounselingCard } from '../CounselingCard/CounselingCard';
import { InActiveTag } from '../OpportunityCard/components/InActiveTag';
import { OpportunityType } from '../OpportunityType/OpportunityType';
import { RateContent } from '../RateContent/RateContent';
import { TitleIcon } from '../TitleIcon/TitleIcon';

export interface OpportunityDetailsSection {
  navTitle: string;
  /* Visually hides the section heading on the page. It remains in the navigation and available for screen readers. */
  navTitleHidden?: boolean;
  /*
   * The content renders the section heading itself, e.g. inside a card. Use <ScrollHeading title={navTitle} … />
   * so that the heading gets the id the navigation scrolls to. Prevents a duplicate heading for screen readers.
   */
  headingInContent?: boolean;
  /* Optional extra text to show after the title. Does not appear in the navigation */
  titleAppendix?: string;
  content: React.ReactNode;
  showAiInfoInTitle?: boolean;
  showInDevOnly?: boolean;
  showDivider?: boolean;
}

export interface OpportunityDetailsProps {
  data: components['schemas']['KoulutusmahdollisuusFullDto'] | components['schemas']['TyomahdollisuusFullDto'];
  isActiveOpportunity?: boolean;
  isLoggedIn: boolean;
  mahdollisuusTyyppi: MahdollisuusTyyppi;
  sections: OpportunityDetailsSection[];
  showAiInfoInTitle?: boolean;
}
/**
 * A generic component for displaying details of an education or job opportunity.
 */
const OpportunityDetails = ({
  data,
  isActiveOpportunity,
  isLoggedIn,
  mahdollisuusTyyppi,
  sections,
  showAiInfoInTitle,
}: OpportunityDetailsProps) => {
  const { isDev } = useEnvironment();
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const title = getLocalizedText(data?.otsikko);
  const { lg } = useMediaQueries();
  const { isSuosikki, toggleSuosikki } = useToolStore(
    useShallow((state) => ({
      isSuosikki: state.suosikit?.some((suosikki) => suosikki.kohdeId === data?.id),
      toggleSuosikki: state.toggleSuosikki,
    })),
  );

  const mahdollisuusAlityyppi = getMahdollisuusAlityyppi({ mahdollisuusTyyppi, ...data });
  const guardedAction = useSessionGuardedAction();
  const isSessionExpired = useIsSessionExpired();
  const toggleFavoriteGuarded = guardedAction(() => {
    if (data?.id) {
      void toggleSuosikki(data.id, mahdollisuusTyyppi);
    }
  });

  const { showDialog, closeAllModals } = useModal();
  const { pathname, search, hash, state } = useLocation();

  const doPrint = () => {
    globalThis.print();
  };

  const filterDevSections = React.useCallback(
    (section: OpportunityDetailsSection) => !section.showInDevOnly || (isDev && section.showInDevOnly),
    [isDev],
  );

  const menuSection: MenuSection = React.useMemo(
    () => ({
      title: t('on-this-page'),
      linkItems: sections.filter(filterDevSections).map((section) => ({
        label: section.navTitle,
        linkComponent: getLinkTo(`#${section.navTitle}`),
      })),
    }),
    [sections, filterDevSections, t],
  );

  const navChildren = React.useMemo(() => {
    const jobVariant = mahdollisuusAlityyppi === 'MUU_TYOMAHDOLLISUUS' ? 'tyomahdollisuus' : 'ammatti';
    const educationVariant = mahdollisuusAlityyppi === 'TUTKINTO' ? 'tutkinto' : 'koulutusmahdollisuus';
    const variant = mahdollisuusTyyppi === 'TYOMAHDOLLISUUS' ? jobVariant : educationVariant;
    return (
      <div className="flex flex-col gap-6">
        <PageNavigation menuSection={menuSection} activeIndicator="dot" />
        <RateContent
          variant={variant}
          area={mahdollisuusTyyppi === 'TYOMAHDOLLISUUS' ? 'Työmahdollisuus' : 'Koulutusmahdollisuus'}
        />
        <CounselingCard />
      </div>
    );
  }, [menuSection, mahdollisuusAlityyppi, mahdollisuusTyyppi]);

  return (
    <MainLayout
      breadcrumbComponent={<Breadcrumb />}
      navChildren={navChildren}
      testId={`${mahdollisuusTyyppi.toLowerCase()}-opportunity-details`}
    >
      {title ? <title>{title}</title> : null}
      <div className="px-5 sm:px-6 lg:pr-0">
        {!lg && (
          <div className="mb-6">
            <PageNavigation menuSection={menuSection} activeIndicator="dot" collapsed />
          </div>
        )}

        <OpportunityHeader
          title={title}
          mahdollisuusTyyppi={mahdollisuusTyyppi}
          mahdollisuusAlityyppi={mahdollisuusAlityyppi}
          showAiInfoInTitle={showAiInfoInTitle}
        />
        {/* Action bar */}
        <div className="my-5 flex flex-wrap items-start gap-3 sm:my-6 print:hidden">
          {isActiveOpportunity === false && <InActiveTag name={title} />}
          <div className="ml-auto flex flex-col items-end gap-3 sm:flex-row sm:justify-end">
            <FavoriteToggle
              isFavorite={isLoggedIn && !!data?.id && isSuosikki}
              opensDialog={!isLoggedIn}
              favoriteName={data?.otsikko}
              onToggleFavorite={() =>
                isLoggedIn || isSessionExpired
                  ? toggleFavoriteGuarded()
                  : showDialog({
                      title: t('common:login'),
                      description: t('login-for-favorites'),
                      closeParentModal: true,
                      footer: createLoginDialogFooter(
                        t,
                        `/${language}/${t('slugs.profile.login')}`,
                        state?.callbackUrl ? `/${language}/${state?.callbackUrl}` : `${pathname}${search}${hash}`,
                        closeAllModals,
                      ),
                      testId: 'login-dialog',
                    })
              }
              className="bg-bg-gray-2"
            />

            <ActionButton
              label={t('common:share')}
              icon={<JodShare className="text-accent" />}
              onClick={() => void share(t('front-page'), title, globalThis.location.href)}
              className="bg-bg-gray-2"
              testId="opportunity-details-share-button"
            />

            {!!globalThis.print && (
              <ActionButton
                label={t('common:print')}
                aria-haspopup="dialog"
                icon={<JodPrint className="text-accent" />}
                onClick={doPrint}
                className="bg-bg-gray-2"
                testId="opportunity-details-print-button"
              />
            )}
          </div>
        </div>
        {/* Sections */}
        {!!data &&
          sections.filter(filterDevSections).map((section) => (
            <div
              key={section.navTitle}
              className="mb-7 flex flex-col"
              data-testid={`${section.navTitle.toLowerCase()}-section`}
            >
              {!section.headingInContent && (
                <ScrollHeading
                  title={section.navTitle}
                  appendix={section.titleAppendix}
                  heading="h2"
                  className={`text-heading-2-mobile sm:text-heading-2 ${section.navTitleHidden ? 'sr-only' : 'mb-3'}`}
                />
              )}
              <div className="flex flex-row justify-between">{section.content}</div>
              {(section.showDivider ?? true) && <div className="border-b border-border-gray" />}
            </div>
          ))}
      </div>
    </MainLayout>
  );
};

interface OpportunityHeaderProps {
  title: string;
  mahdollisuusTyyppi: MahdollisuusTyyppi;
  mahdollisuusAlityyppi: MahdollisuusAlityyppi;
  showAiInfoInTitle?: boolean;
}

const OpportunityHeader = ({
  title,
  mahdollisuusTyyppi,
  mahdollisuusAlityyppi,
  showAiInfoInTitle = false,
}: OpportunityHeaderProps) => {
  const bgColorClassName = mahdollisuusTyyppi === 'KOULUTUSMAHDOLLISUUS' ? 'bg-primary-2-dark' : 'bg-primary-4-dark-2';
  const textColorClassName =
    mahdollisuusTyyppi === 'KOULUTUSMAHDOLLISUUS' ? 'text-primary-2-dark' : 'text-primary-4-dark-2';
  return (
    <div className="flex flex-row">
      <div
        className={`flex aspect-square size-9 items-center justify-center rounded-full text-white ${bgColorClassName} print:hidden`}
      >
        <TitleIcon mahdollisuusAlityyppi={mahdollisuusAlityyppi} />
      </div>
      <div className="ml-4 flex flex-col justify-center">
        <OpportunityType mahdollisuusAlityyppi={mahdollisuusAlityyppi} showTypeTooltip />
        <h1
          data-testid={'opportunity-heading-title'}
          className={`text-heading-1-mobile hyphens-auto sm:text-heading-1 ${textColorClassName} text-pretty wrap-break-word focus:outline-0`}
        >
          {title}
          {showAiInfoInTitle && (
            <div className="ml-2 inline *:align-top print:hidden">
              {
                <AiInfo
                  type={mahdollisuusTyyppi === 'KOULUTUSMAHDOLLISUUS' ? 'education-opportunity' : 'job-opportunity'}
                />
              }
            </div>
          )}
        </h1>
      </div>
    </div>
  );
};

export default OpportunityDetails;
