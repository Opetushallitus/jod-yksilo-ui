import React from 'react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink, Outlet, useLoaderData, useLocation, useMatch } from 'react-router';

import {
  Button,
  Chatbot,
  CookieConsentProvider,
  Footer,
  LanguageButton,
  MatomoTracker,
  MenuButton,
  NavigationBar,
  NoteStackProvider,
  pictureToImageSet,
  ServiceVariantProvider,
  SkipLink,
  useCookieConsent,
  useMediaQueries,
  useNoteStack,
  UserButton,
} from '@jod/design-system';

import feedbackBg from '@/../assets/feedback.jpg?preset=bg';
import { FeedbackModal } from '@/components';
import { HeaderSearch } from '@/components/HeaderSearch/HeaderSearch';
import { NavMenu } from '@/components/NavMenu/NavMenu';
import { Toaster } from '@/components/Toaster/Toaster';
import { useLocalizedRoutes } from '@/hooks/useLocalizedRoutes';
import { ModalProvider } from '@/hooks/useModal/ModalProvider';
import { useYksiloData } from '@/hooks/useYksiloData';
import { langLabels, loadRemoteTranslations, supportedLanguageCodes, type LangCode } from '@/i18n/config';
import { useIsLoggedIn, useSessionManagerStore } from '@/stores/useSessionManagerStore';
import { useToolStore } from '@/stores/useToolStore';
import { isFeatureEnabled } from '@/utils/features';
import { getNotifications, loadNotifications } from '@/utils/notifications';
import { getLinkTo } from '@/utils/routeUtils';

import WelcomePathModal from '../Profile/WelcomePathModal/WelcomePathModal';
import { LogoutFormContext } from './LogoutFormContext';
import { useSessionManagerNotifications } from './useSessionManagerNotifications';

const LanguageButtonWrapper = ({ responsive }: { responsive?: boolean }) => {
  const {
    i18n: { language },
  } = useTranslation();
  const { generateLocalizedPath } = useLocalizedRoutes();
  return (
    <LanguageButton
      serviceVariant="yksilo"
      testId="language-button"
      language={language as LangCode}
      supportedLanguageCodes={supportedLanguageCodes}
      generateLocalizedPath={generateLocalizedPath}
      linkComponent={Link}
      responsive={responsive}
      translations={{
        fi: { change: 'Vaihda kieli.', label: langLabels.fi },
        sv: { change: 'Andra språk.', label: langLabels.sv },
        en: { change: 'Change language.', label: langLabels.en },
      }}
    />
  );
};

const subscribeNothing = () => () => {};

const getSiteId = () => {
  const { hostname } = globalThis.location;
  if (hostname === 'osaamispolku.fi') {
    return 36;
  } else if (hostname === 'jodtestaus.fi') {
    return 38;
  } else {
    return 37;
  }
};

const getNoSiteId = () => undefined;

const Root = () => {
  const { t, i18n } = useTranslation();
  const language = i18n.language;
  const resetToolStore = useToolStore((state) => state.reset);
  const location = useLocation();
  const { addPermanentNote, removePermanentNote, addTemporaryNote, removeTemporaryNote } = useNoteStack();
  const [navMenuOpen, setNavMenuOpen] = React.useState(false);
  const [feedbackVisible, setFeedbackVisible] = React.useState(false);
  const [searchInputVisible, setSearchInputVisible] = React.useState(false);
  const logoutForm = React.useRef<HTMLFormElement>(null);
  const isCvPage = !!useMatch(`/${language}/cv`);

  const data = useLoaderData();
  const menuButtonRef = React.useRef<HTMLButtonElement>(null);
  // The hostname is not known when the page is rendered on the server, so the tracker is rendered only after hydration.
  const siteId = React.useSyncExternalStore(subscribeNothing, getSiteId, getNoSiteId);

  const isLoggedIn = useIsLoggedIn();
  const firstName = useSessionManagerStore((state) => state.user?.etunimi);
  const csrfToken = useSessionManagerStore((state) => state.csrf?.token);
  const isOnProtectedRoute = useMatch(`/${language}/${t('slugs.profile.index')}/*`);
  const isOnSearchPage = useMatch(`/${language}/${t('slugs.search')}/*`);
  const { sm } = useMediaQueries();
  const showServiceName = sm || !searchInputVisible;
  useSessionManagerNotifications({
    data,
    language,
    t,
    location,
    isOnProtectedRoute: !!isOnProtectedRoute,
    addPermanentNote,
    removePermanentNote,
    addTemporaryNote,
    removeTemporaryNote,
  });

  const logout = () => {
    resetToolStore();
    void useSessionManagerStore.getState().expireSession('logout');
    logoutForm.current?.submit();
  };

  // Tries to focus the first h1 inside main content or the skip link if no h1 found
  React.useEffect(() => {
    setTimeout(() => {
      const mainElement = document.querySelector('#jod-main');
      const firstHeading = mainElement?.querySelector('h1') || document.querySelector('h1');

      if (firstHeading) {
        firstHeading.setAttribute('tabIndex', '-1');
        firstHeading.focus({ preventScroll: true });
      } else {
        const skipLink = document.querySelector<HTMLAnchorElement>('a[href="#jod-main"]');
        skipLink?.focus();
      }
    });
  }, [location.pathname]);

  React.useEffect(() => {
    document.documentElement.setAttribute('lang', language);
  }, [language]);

  const moreInfoLinks = [
    {
      href: `/${language}/${t('common:slugs.about-service')}`,
      label: t('common:footer.more-info-links.about-service'),
    },
    {
      href: `/${language}/${t('common:slugs.privacy-and-cookies')}`,
      label: t('common:footer.more-info-links.privacy-and-cookies'),
    },
    {
      href: `/${language}/${t('common:slugs.data-sources')}`,
      label: t('common:footer.more-info-links.data-sources'),
    },
    {
      href: `/${language}/${t('common:slugs.ai-usage')}`,
      label: t('common:footer.more-info-links.ai-usage'),
    },
    {
      href: `/${language}/${t('common:slugs.accessibility')}`,
      label: t('common:footer.more-info-links.accessibility'),
    },
  ];

  const socialMedia: React.ComponentProps<typeof Footer>['socialMedia'] = {
    facebook: {
      href: 'https://www.facebook.com/osaamispolku',
      label: t('common:footer.social-media.facebook'),
    },
    instagram: {
      href: 'https://www.instagram.com/osaamispolku/',
      label: t('common:footer.social-media.instagram'),
    },
    linkedin: {
      href: 'https://www.linkedin.com/company/osaamispolku',
      label: t('common:footer.social-media.linkedin'),
    },
  };

  const userMenuProfileFrontUrl = `${t('slugs.profile.index')}/${t('slugs.profile.front')}`;
  const loginPageUrl = `/${language}/${t('slugs.profile.login')}`;
  const isProfileActive = !!useMatch(`/${language}/${t('slugs.profile.index')}/*`);

  // The notifications are read from the remote translations, so they are loaded once after hydration.
  const [notificationsLoaded, setNotificationsLoaded] = React.useState(false);
  const notificationsRequested = React.useRef(false);
  React.useEffect(() => {
    if (notificationsRequested.current) {
      return;
    }
    notificationsRequested.current = true;
    void loadRemoteTranslations()
      .then(loadNotifications)
      .finally(() => setNotificationsLoaded(true));
  }, []);

  React.useEffect(() => {
    if (!notificationsLoaded) {
      return;
    }
    getNotifications().forEach((notification) => {
      addTemporaryNote(() => ({
        id: notification.id,
        title: notification.title[language as LangCode],
        description: notification.description[language as LangCode],
        variant: notification.variant,
        readMoreComponent: notification.link ? (
          <Button
            size="sm"
            variant="white"
            label={notification.link.label[language as LangCode]}
            linkComponent={getLinkTo(notification.link.url[language as LangCode], {
              useAnchor: true,
              target: '_blank',
            })}
          />
        ) : undefined,
        isCollapsed: false,
      }));
    });
  }, [notificationsLoaded, addTemporaryNote, t, language]);

  // Show a banner when the backend redirects here after a failed login,
  React.useEffect(() => {
    const url = new URL(globalThis.location.href);
    const params = url.searchParams;
    if (params.get('error') !== 'AUTHENTICATION_FAILURE') {
      return;
    }
    const reason = params.get('reason');
    const description =
      reason === 'AUTHENTICATION_METHOD_NOT_ALLOWED'
        ? t('common:session.auth-error.reason.method-not-allowed')
        : undefined;
    // Clean the params from the URL so a reload won't re-show the banner.
    params.delete('error');
    params.delete('reason');
    const query = params.toString();
    const cleaned = url.pathname + (query ? `?${query}` : '') + url.hash;
    globalThis.history.replaceState(null, '', cleaned);

    addTemporaryNote(() => ({
      id: 'auth-error',
      title: t('common:session.auth-error.title'),
      description,
      variant: 'error',
      isCollapsed: false,
    }));
    // Run once on mount; intentionally no dependencies.
    // oxlint-disable-next-line eslint-plugin-react-hooks/exhaustive-deps
  }, []);

  const { open: openCookieConsent } = useCookieConsent();

  const { data: yksiloData, isLoading } = useYksiloData();

  return (
    <div
      className="flex min-h-screen flex-col bg-bg-gray text-primary-gray"
      style={{ '--feedback-bg': pictureToImageSet(feedbackBg) } as React.CSSProperties}
      data-testid="app-root"
    >
      <link rel="manifest" href={`/manifest-${language}.json`} crossOrigin="use-credentials" />
      <header role="banner" className="sticky top-0 z-30 print:hidden" data-testid="app-header">
        <SkipLink hash="#jod-main" label={t('common:skiplinks.main')} />
        <form action="/yksilo/logout" method="POST" hidden ref={logoutForm}>
          <input type="hidden" name="_csrf" value={csrfToken ?? ''} />
          <input type="hidden" name="lang" value={language} />
        </form>
        <NavigationBar
          logo={{ to: `/${language}`, language, srText: t('common:osaamispolku') }}
          menuComponent={
            isCvPage ? null : <MenuButton onClick={() => setNavMenuOpen(!navMenuOpen)} label={t('common:menu')} />
          }
          languageButtonComponent={<LanguageButtonWrapper />}
          userButtonComponent={
            isCvPage ? null : (
              <UserButton
                serviceVariant="yksilo"
                firstName={firstName}
                isProfileActive={isProfileActive}
                profileLabel={t('profile.index')}
                profileLinkComponent={(props) => <NavLink to={userMenuProfileFrontUrl} {...props} />}
                isLoggedIn={isLoggedIn}
                loginLabel={t('common:login')}
                loginLinkComponent={(props) => <NavLink to={loginPageUrl} {...props} />}
                logoutLabel={t('common:logout')}
                onLogout={logout}
              />
            )
          }
          renderLink={({ to, className, children }) => (
            <Link to={to} className={className}>
              {children as React.ReactNode}
            </Link>
          )}
          serviceBarVariant="yksilo"
          serviceBarTitle={showServiceName ? t('my-competence-path') : undefined}
          serviceBarContent={
            isFeatureEnabled('MAHDOLLISUUDET_HAKU')
              ? !isOnSearchPage && (
                  <HeaderSearch searchInputVisible={searchInputVisible} setSearchInputVisible={setSearchInputVisible} />
                )
              : undefined
          }
          translations={{
            showAllNotesLabel: t('common:show-all'),
            ariaLabelCloseNote: t('close'),
          }}
          testId="navigation-bar"
        />
      </header>

      {!isLoading && !yksiloData.tervetuloapolku && isLoggedIn && <WelcomePathModal yksiloData={yksiloData} />}

      <LogoutFormContext.Provider value={logoutForm}>
        <NavMenu
          open={navMenuOpen}
          onClose={() => {
            setNavMenuOpen(false);
            // Return focus to menu button when menu is closed for a11y
            setTimeout(() => {
              menuButtonRef.current?.focus();
            }, 1);
          }}
        />
        <ServiceVariantProvider value="yksilo">
          <Outlet />
        </ServiceVariantProvider>
      </LogoutFormContext.Provider>

      <Chatbot ariaLabel={t('common:chatbot.name')} />

      <Footer
        language={language}
        okmLabel={t('common:footer.logos.okm-label')}
        temLabel={t('common:footer.logos.tem-label')}
        ophLabel={t('common:footer.logos.oph-label')}
        kehaLabel={t('common:footer.logos.keha-label')}
        cooperationTitle={t('common:footer.cooperation-title')}
        fundingTitle={t('common:footer.funding-title')}
        moreInfoTitle={t('common:footer.more-info-title')}
        moreInfoDescription={t('common:footer.more-info-description')}
        moreInfoLinks={moreInfoLinks}
        feedbackTitle={t('common:footer.feedback-title')}
        feedbackContent={t('common:footer.feedback-content')}
        feedbackButtonLabel={t('common:footer.feedback-button-label')}
        feedbackOnClick={() => setFeedbackVisible(true)}
        feedbackBgImageClassName="bg-(image:--feedback-bg) bg-cover bg-[50%_50%]"
        copyright={t('common:footer.copyright')}
        externalLinkIconAriaLabel={t('common:external-link')}
        socialMedia={socialMedia}
        socialMediaLabel={t('common:footer.social-media-label')}
        testId="footer"
        cookieSettingsLabel={t('common:footer.cookie-settings-label')}
        onCookieSettingsClick={() => openCookieConsent()}
      />
      <FeedbackModal
        isOpen={feedbackVisible}
        onClose={() => setFeedbackVisible(false)}
        section="Osaamispolkuni"
        area="Alatunniste"
        language={language as LangCode}
      />
      <Toaster />
      {siteId && (
        <MatomoTracker trackerUrl="https://analytiikka.opintopolku.fi" siteId={siteId} pathname={location.pathname} />
      )}
    </div>
  );
};

const RootWithCookieConsentProvider = () => {
  const { t } = useTranslation();

  return (
    <CookieConsentProvider
      serviceVariant="yksilo"
      languageButtonComponent={<LanguageButtonWrapper responsive={false} />}
      translations={{
        guard: {
          buttonLabel: t('common:cookie-consent.guard.buttonLabel'),
          description: t('common:cookie-consent.guard.description'),
          title: t('common:cookie-consent.guard.title'),
        },
        modal: {
          acceptAllLabel: t('common:cookie-consent.modal.acceptAllLabel'),
          cookieCategoriesLabel: t('common:cookie-consent.modal.cookieCategoriesLabel'),
          cookiesCategoriesNecessary: t('common:cookie-consent.modal.cookiesCategoriesNecessary'),
          cookiesCategoriesThirdParty: t('common:cookie-consent.modal.cookiesCategoriesThirdParty'),
          currentSelectionLabel: t('common:cookie-consent.modal.currentSelectionLabel'),
          declineOptionalLabel: t('common:cookie-consent.modal.declineOptionalLabel'),
          description: t('common:cookie-consent.modal.description'),
          name: t('common:cookie-consent.modal.name'),
          readMoreHref: t('common:cookie-consent.modal.readMoreHref'),
          readMoreLabel: t('common:cookie-consent.modal.readMoreLabel'),
          externalLinkIconAriaLabel: t('common:external-link'),
          statisticsDescription: t('common:cookie-consent.modal.statisticsDescription'),
          title: t('common:cookie-consent.modal.title'),
        },
      }}
    >
      <Root />
    </CookieConsentProvider>
  );
};

const RootRoute = () => (
  <NoteStackProvider>
    <ModalProvider>
      <RootWithCookieConsentProvider />
    </ModalProvider>
  </NoteStackProvider>
);

// The server renders without a user; the client loader reads the session after hydration.
export const loader = () => null;

export { clientLoader, clientMiddleware } from './loader';
export { middleware } from './middleware';
export { default as ErrorBoundary } from './ErrorBoundary';
export default RootRoute;
