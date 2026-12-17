import type { TFunction } from 'i18next';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { useShallow } from 'zustand/shallow';

import { Button, cx, IconHeading, Spinner, useMediaQueries, useNoteStack } from '@jod/design-system';
import { JodArrowRight, JodCompass, JodInfo, JodSettings } from '@jod/design-system/icons';

import { withYksiloContext } from '@/auth';
import { AiInfo, Breadcrumb, OpportunityCard } from '@/components';
import { NavLinkBasedOnAuth } from '@/components/NavMenu/NavLinkBasedOnAuth';
import { OpportunityCardSkeleton } from '@/components/OpportunityCard';
import { RateContent } from '@/components/RateContent/RateContent';
import { TooltipWrapper } from '@/components/Tooltip/TooltipWrapper';
import { useModal } from '@/hooks/useModal';
import { useSessionGuardedAction } from '@/hooks/useSessionGuardedAction';
import { HydrateFallback } from '@/routes/Root/HydrateFallback';
import AdditionalSupport from '@/routes/Tool/AdditionalSupport';
import { useIsLoggedIn } from '@/stores/useSessionManagerStore';
import { useToolStore } from '@/stores/useToolStore';
import { getLocalizedText } from '@/utils';

import { getTypeSlug } from '../Profile/utils';
import Competences from './Competences';
import ToolAccordion from './components/ToolAccordion';
import { useTool } from './hook/useTool';
import Interests from './Interests';
import loader from './loader';
import { OnboardingTour } from './OnboardingTour';
import ProfileImportExport from './ProfileImportExport';
import ToolSettings from './ToolSettings';
import { getMahdollisuusAlityyppi } from './utils';
import YourOpportunitiesPagination from './YourOpportunitiesPagination';

const ExploreOpportunities = () => {
  const { t, i18n } = useTranslation();
  const {
    ammattiryhmaNimet,
    mahdollisuusEhdotukset,
    mixedMahdollisuudet,
    suosikit,
    filters,
    isLoading,
    totalItems,
    toggleSuosikki,
    updateEhdotuksetAndTyomahdollisuudet,
  } = useToolStore(
    useShallow((state) => ({
      ammattiryhmaNimet: state.ammattiryhmaNimet,
      mahdollisuusEhdotukset: state.mahdollisuusEhdotukset,
      mixedMahdollisuudet: state.mixedMahdollisuudet,
      suosikit: state.suosikit,
      filters: state.filters,
      isLoading: state.ehdotuksetLoading || state.mahdollisuudetLoading,
      totalItems: state.filteredMahdollisuudetCount,
      toggleSuosikki: state.toggleSuosikki,
      updateEhdotuksetAndTyomahdollisuudet: state.updateEhdotuksetAndTyomahdollisuudet,
    })),
  );

  const scrollRef = React.useRef<HTMLUListElement>(null);
  const isLoggedIn = useIsLoggedIn();
  const guardedAction = useSessionGuardedAction();
  const { showModal } = useModal();
  const { lg } = useMediaQueries();

  const onUpdate = () => {
    void updateEhdotuksetAndTyomahdollisuudet(isLoggedIn, false);
  };

  const getTotalFilterCount = React.useCallback(() => {
    return Object.values(filters).reduce((total, filter) => total + (filter?.length ?? 0), 0);
  }, [filters]);

  const toggleFiltersText = React.useMemo(() => {
    return t('tool.settings.toggle-open', { count: getTotalFilterCount() });
  }, [getTotalFilterCount, t]);

  const statusText = isLoading ? t('tool.updating') : t('tool.opportunities-loaded', { count: totalItems });
  const { permanentNotesHeight, isCollapsed } = useNoteStack();
  const top = `${(lg ? 68 : 120) + (isCollapsed ? 0 : 36) + permanentNotesHeight}px`;

  return (
    <>
      <div className="sticky z-10 -mx-1 bg-bg-gray px-1 transition-[top] duration-300 lg:pt-4" style={{ top }}>
        <div className="flex h-9 items-center justify-end not-lg:mb-3 not-lg:w-full not-lg:bg-white not-lg:px-4 lg:justify-between lg:pb-4">
          {lg && (
            <h2
              id="opportunities-title"
              tabIndex={-1}
              className="text-heading-2-mobile sm:text-heading-2"
              data-testid="opportunities-title"
            >
              {t('tool.your-opportunities.title')}
            </h2>
          )}
          <div className="flex h-fit gap-6">
            <Button
              aria-label={toggleFiltersText}
              label={toggleFiltersText}
              ariaHaspopup="dialog"
              variant="gray"
              size="sm"
              serviceVariant="yksilo"
              onClick={() => {
                globalThis._paq?.push(['trackEvent', 'yksilo.Kartoitustyökalut', 'Klikkaus', 'Säätimet']);
                showModal(ToolSettings, {
                  onUpdate,
                });
              }}
              testId="open-tool-settings"
              icon={<JodSettings className="text-accent!" />}
              iconSide="left"
              className="bg-bg-gray-2!"
            />
          </div>
        </div>
      </div>

      <section aria-busy={isLoading} data-testid={isLoading ? 'opportunities-loading' : 'opportunities-loaded'}>
        <div role="status" aria-live="polite" className="sr-only">
          {statusText}
        </div>

        {isLoading ? (
          <div aria-hidden="true" className="mb-8 flex flex-col gap-5 sm:gap-3">
            <OpportunityCardSkeleton />
            <OpportunityCardSkeleton />
          </div>
        ) : (
          <>
            <ul
              id="tool-your-opportunities-list"
              ref={scrollRef}
              className="flex flex-col gap-5 sm:gap-3"
              style={{
                scrollMarginTop: '140px',
              }}
              data-testid="tool-opportunities-list"
            >
              {mixedMahdollisuudet.map((mahdollisuus) => {
                const { id, mahdollisuusTyyppi } = mahdollisuus;
                const ehdotus = mahdollisuusEhdotukset?.[id];
                const isFavorite = suosikit?.find((s) => s.kohdeId === id) !== undefined;

                return ehdotus ? (
                  <OpportunityCard
                    key={id}
                    as="li"
                    from="tool"
                    to={`/${i18n.language}/${getTypeSlug(mahdollisuusTyyppi)}/${id}`}
                    isFavorite={isFavorite}
                    isLoggedIn={isLoggedIn}
                    toggleFavorite={guardedAction(toggleSuosikki, id, ehdotus.tyyppi)}
                    name={getLocalizedText(mahdollisuus.otsikko)}
                    description={getLocalizedText(mahdollisuus.tiivistelma)}
                    matchValue={ehdotus?.pisteet ?? undefined}
                    matchLabel={t('fit')}
                    headingLevel="h3"
                    ammattiryhma={mahdollisuus.ammattiryhma}
                    ammattiryhmaNimet={ammattiryhmaNimet}
                    kesto={mahdollisuus.kesto}
                    yleisinKoulutusala={mahdollisuus.yleisinKoulutusala}
                    mahdollisuusTyyppi={mahdollisuusTyyppi}
                    mahdollisuusAlityyppi={getMahdollisuusAlityyppi(mahdollisuus)}
                    rateId={id}
                  />
                ) : null;
              })}
            </ul>

            {!lg && <UpdateEhdotuksetAndTyomahdollisuudetButton className="mt-5 mb-8 border-t-2 border-bg-gray" />}

            <YourOpportunitiesPagination scrollRef={scrollRef} ariaLabel={t('pagination.bottom')} className="my-7" />
          </>
        )}
      </section>
    </>
  );
};

const ProfileLinkComponent = ({ className, children }: { className?: string; children: React.ReactNode }) => {
  const isLoggedIn = useIsLoggedIn();
  const { t, i18n } = useTranslation();

  return (
    <NavLinkBasedOnAuth
      className={className}
      to={`${t('slugs.profile.index')}/${t('slugs.profile.front')}`}
      shouldLogin={!isLoggedIn}
      lang={i18n.language}
      testId="tool-go-to-profile-link"
    >
      {children}
    </NavLinkBasedOnAuth>
  );
};

const UpdateEhdotuksetAndTyomahdollisuudetButton = ({ id, className }: { id?: string; className?: string }) => {
  const { t } = useTranslation();
  const isLoggedIn = useIsLoggedIn();
  const { settingsHaveChanged, isLoading, updateEhdotuksetAndTyomahdollisuudet } = useToolStore(
    useShallow((state) => ({
      settingsHaveChanged: state.settingsHaveChanged,
      isLoading: state.ehdotuksetLoading || state.mahdollisuudetLoading,
      updateEhdotuksetAndTyomahdollisuudet: state.updateEhdotuksetAndTyomahdollisuudet,
    })),
  );

  const buttonRef = React.useRef<HTMLDivElement>(null);
  const [isSticky, setIsSticky] = React.useState(false);

  React.useEffect(() => {
    if (!buttonRef.current) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        // When element is intersecting with viewport from bottom, it's not sticky
        setIsSticky(!entry.isIntersecting);
      },
      { threshold: [1], rootMargin: '0px 0px -1px 0px' },
    );

    observer.observe(buttonRef.current);

    return () => observer.disconnect();
  }, []);

  const onUpdateResults = async (loading: boolean) => {
    if (loading) {
      return;
    }
    globalThis._paq?.push(['trackEvent', 'yksilo.Kartoitustyökalut', 'Klikkaus', 'Päivitys']);
    await updateEhdotuksetAndTyomahdollisuudet(isLoggedIn, false);
  };

  const updateButtonLabel = isLoading ? t('updating-list') : t('update');
  return (
    <div
      ref={buttonRef}
      id={id}
      className={`sticky bottom-0 ${isSticky ? 'rounded-t-none' : 'rounded-t-md'} flex items-center justify-center rounded-b-md bg-white py-5 ${className}`}
    >
      <div className="flex items-center gap-2 py-2">
        <Button
          size="sm"
          label={updateButtonLabel}
          variant="accent"
          onClick={() => onUpdateResults(isLoading)}
          disabled={!settingsHaveChanged}
          icon={isLoading ? <Spinner color="white" size={20} /> : undefined}
          iconSide={isLoading ? 'right' : undefined}
          testId="update-opportunities"
        />

        <TooltipWrapper
          tooltipPlacement="top"
          tooltipContent={<div className="max-w-[290px] text-body-xs leading-5">{t('tool.update-tooltip-info')}</div>}
        >
          <JodInfo size={18} className="text-secondary-gray" />
        </TooltipWrapper>
      </div>
    </div>
  );
};

const YourInfoGroup = ({ children }: { children: React.ReactNode }) => {
  return <div className="flex flex-col gap-4 lg:gap-3 lg:rounded-[12px] lg:bg-[#CCD1D8] lg:p-3">{children}</div>;
};
const YourInfoGroupSeparator = () => {
  const { lg } = useMediaQueries();
  return lg ? null : <div className="mx-5 border-t-4 border-primary-5-light-2" />;
};

const YourInfo = () => {
  const { lg } = useMediaQueries();
  const { t } = useTranslation();
  const isLoggedIn = useIsLoggedIn();

  const { mappedKiinnostukset, mappedOsaamiset, profileCompetencesCount } = useTool();

  const kiinnostuksetCount = mappedKiinnostukset.length;
  const osaamisetCount = mappedOsaamiset.length;

  return (
    <>
      <div id="tool-your-info" className="flex flex-col gap-4">
        <YourInfoGroup>
          <div id="tool-your-info-group-1" className="flex flex-col gap-4 lg:gap-3">
            <ToolAccordion title={t('tool.interests', { count: kiinnostuksetCount })} testId="tool-interests-accordion">
              <Interests />
            </ToolAccordion>

            <ToolAccordion
              title={t('tool.map-your-skills', { count: osaamisetCount })}
              testId="tool-competences-accordion"
            >
              <Competences />
            </ToolAccordion>

            <ToolAccordion
              title={t('tool.competency-profile.title', {
                count: profileCompetencesCount,
              })}
              testId="tool-profile-accordion"
            >
              <ProfileImportExport />
            </ToolAccordion>
          </div>

          <UpdateEhdotuksetAndTyomahdollisuudetButton
            id="tool-update-opportunities-button"
            className={cx('rounded border-t-2', lg && 'border-primary-5-light-2', !lg && 'border-bg-gray')}
          />
        </YourInfoGroup>

        <YourInfoGroupSeparator />

        <YourInfoGroup>
          <ToolAccordion title={t('tool.tools.title')} testId="tool-tools-accordion">
            <AdditionalSupport />
          </ToolAccordion>
        </YourInfoGroup>
      </div>
      <div className="lg:mx-3">
        <RateContent variant="kohtaanto" area="Kohtaanto työkalu" size="md" />
      </div>

      <div className="flex flex-col gap-3 rounded-md bg-primary-1-dark-2 px-5 py-6 text-white lg:mx-3">
        <h2 className="text-heading-2-mobile sm:text-heading-2" data-testid="tool-go-to-profile-banner-title">
          {isLoggedIn ? t('profile.banner.title.logged-in') : t('profile.banner.title.unlogged')}
        </h2>
        <div className="flex flex-col gap-6">
          <p className="text-body-lg-mobile sm:text-body-lg">
            {isLoggedIn ? t('profile.banner.description.logged-in') : t('profile.banner.description.unlogged')}
          </p>
          <Button
            label={isLoggedIn ? t('profile.banner.link-text.logged-in') : t('profile.banner.link-text.unlogged')}
            variant="white"
            size="lg"
            linkComponent={ProfileLinkComponent}
            iconSide="right"
            testId="tool-go-to-profile"
            icon={<JodArrowRight />}
            className="w-fit"
          />
        </div>
      </div>
    </>
  );
};

const Tool = () => {
  type TabName = 'info' | 'opportunities';
  const STORAGE_KEY = 'jod_tool_last_active_tab';
  const DEFAULT_TAB: TabName = 'info';

  const { t } = useTranslation();
  const { lg, reduceMotion } = useMediaQueries();
  const savedTab: TabName = React.useMemo(() => {
    try {
      const stored = globalThis.sessionStorage.getItem(STORAGE_KEY) as TabName;
      return stored ?? DEFAULT_TAB;
    } catch {
      return DEFAULT_TAB;
    }
  }, [STORAGE_KEY]);

  const [currentTab, setCurrentTab] = React.useState<TabName>(savedTab);
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const [onboardingTourActive, setOnboardingTourActive] = React.useState(false);

  React.useEffect(() => {
    const validTabs: TabName[] = ['info', 'opportunities'];

    if (savedTab && validTabs.includes(savedTab)) {
      setCurrentTab(savedTab);
    }
  }, [savedTab]);

  /**
   * Hide AI chatbot from the Tool page
   */
  React.useEffect(() => {
    let chatBotElement = document.getElementById('ai-agent-component-root');
    let originalDisplay = '';

    if (chatBotElement) {
      // Chatbot already exists, hide it immediately
      originalDisplay = chatBotElement.style.display || '';
      chatBotElement.style.display = 'none';
    } else {
      // Chatbot doesn't exist yet - wait for it with MutationObserver
      const observer = new MutationObserver(() => {
        chatBotElement = document.getElementById('ai-agent-component-root');
        if (chatBotElement) {
          originalDisplay = chatBotElement.style.display || '';
          chatBotElement.style.display = 'none';
        }
      });

      // Observe the entire document for child additions
      observer.observe(document.body, {
        childList: true,
        subtree: true,
      });

      return () => {
        observer.disconnect();
        if (chatBotElement) {
          chatBotElement.style.display = originalDisplay;
        }
      };
    }

    // Cleanup when component unmounts
    return () => {
      if (chatBotElement) {
        chatBotElement.style.display = originalDisplay;
      }
    };
  }, []);

  const setTab = React.useCallback(
    (tab: TabName) => {
      setCurrentTab(tab);
      globalThis.sessionStorage.setItem(STORAGE_KEY, tab);

      if (scrollRef.current && onboardingTourActive) {
        scrollRef.current.scrollIntoView({ behavior: reduceMotion ? 'instant' : 'smooth' });
      } else {
        window.scrollTo({ top: 0, behavior: reduceMotion ? 'instant' : 'smooth' });
      }
    },
    [onboardingTourActive, reduceMotion],
  );

  const tabs = React.useMemo(
    () => [
      {
        key: 'info' as const,
        text: t('tool.my-own-data.title'),
        active: currentTab === 'info',
        onclick: () => setTab('info'),
      },
      {
        key: 'opportunities' as const,
        text: t('tool.your-opportunities.title'),
        active: currentTab === 'opportunities',
        onclick: () => setTab('opportunities'),
      },
    ],
    [currentTab, setTab, t],
  );

  const onKeyDown = React.useCallback(
    (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
      let targetIndex: number;
      switch (event.key) {
        case 'ArrowLeft':
          targetIndex = Math.max(index - 1, 0);
          break;
        case 'ArrowRight':
          targetIndex = Math.min(index + 1, tabs.length - 1);
          break;
        case 'Home':
          targetIndex = 0;
          break;
        case 'End':
          targetIndex = tabs.length - 1;
          break;
        default:
          return;
      }
      event.stopPropagation();
      event.preventDefault();
      const target = tabs[targetIndex];
      if (target && targetIndex !== index) {
        target.onclick();
        document.getElementById(`tool-tab-${target.key}`)?.focus();
      }
    },
    [tabs],
  );

  const { permanentNotesHeight, isCollapsed } = useNoteStack();
  // The 36px service bar of the header is shown while scrolling up
  const top = `${(lg ? 68 : 66) + (isCollapsed ? 0 : 36) + permanentNotesHeight}px`;

  return (
    <main role="main" id="jod-main" className="mx-auto w-full max-w-[1140px] px-5 pt-11 pb-6" data-testid="tool-main">
      <div className="mb-6">
        <Breadcrumb />
      </div>
      <div className="flex">
        <IconHeading icon={<JodCompass className="text-white" />} title={t('tool.title')} testId="tool-title" />
        <div className="ml-1 print:hidden">{<AiInfo type="tool" />}</div>
      </div>
      <div className="mb-6" ref={scrollRef}>
        <p className="max-w-[700px] text-body-lg-mobile sm:text-body-lg">{t('tool.description')}</p>
        <div className="mt-7">
          <OnboardingTour setOnboardingTourActive={setOnboardingTourActive} setCurrentTab={setCurrentTab} />
        </div>
      </div>
      <title>{t('tool.title')}</title>
      {lg ? (
        // Desktop
        <div className="grid grid-cols-1 lg:grid-cols-12 lg:gap-7">
          <div className="col-span-1 max-h-fit lg:col-span-5">
            <div
              className="sticky z-10 bg-bg-gray transition-[top] duration-300 lg:-mx-3 lg:px-3 lg:pt-4"
              style={{
                top,
              }}
            >
              <h2 className="h-9 text-heading-2-mobile sm:text-heading-2" data-testid="tool-my-own-data-title">
                {t('tool.my-own-data.title')}
              </h2>
            </div>
            <div className="-mx-3 flex flex-col gap-4">
              <YourInfo />
            </div>
          </div>
          <div className="col-span-1 lg:col-span-7">
            {!lg && (
              <h2
                id="opportunities-title"
                tabIndex={-1}
                className="text-heading-3-mobile sm:text-heading-3"
                data-testid="tool-your-opportunities-title"
              >
                {t('tool.your-opportunities.title')}
              </h2>
            )}
            <ExploreOpportunities />
          </div>
        </div>
      ) : (
        // Mobile
        <>
          <div className="sticky z-10 -mx-5 bg-bg-gray pt-4 transition-[top] duration-300" style={{ top }}>
            <div id="tool-tabs" role="tablist" className="flex gap-3 px-5 text-button-sm select-none">
              {tabs.map((tab, index) => (
                <button
                  type="button"
                  data-testid={`toggle-tab-${tab.key}`}
                  key={tab.key}
                  onClick={tab.onclick}
                  role="tab"
                  aria-controls={`tool-tabpanel-${tab.key}`}
                  tabIndex={tab.active ? 0 : -1}
                  onKeyDown={(event) => onKeyDown(event, index)}
                  id={`tool-tab-${tab.key}`}
                  aria-selected={tab.active}
                  className={cx('flex grow cursor-pointer items-center justify-center rounded-t-md bg-white py-4', {
                    'text-accent': tab.active,
                    'bg-bg-gray-2': !tab.active,
                  })}
                >
                  {tab.text}
                </button>
              ))}
            </div>
          </div>
          <div
            id={`tool-tabpanel-${currentTab}`}
            role="tabpanel"
            tabIndex={0}
            aria-labelledby={`tool-tab-${currentTab}`}
            className={cx('flex w-full flex-col')}
            data-testid={`tool-tabpanel-${currentTab}`}
          >
            {currentTab === 'info' ? (
              <div className="-mx-5 flex flex-col gap-5">
                <YourInfo />
              </div>
            ) : (
              <div className="-mx-5">
                <ExploreOpportunities />
              </div>
            )}
          </div>
        </>
      )}
    </main>
  );
};

export default Tool;

export const clientLoader = withYksiloContext(loader, false);

export { HydrateFallback };

export const handle = { title: (t: TFunction) => t('tool.title') };
