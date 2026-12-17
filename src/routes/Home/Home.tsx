import React from 'react';
import { useTranslation } from 'react-i18next';
import { Link, To, useLoaderData } from 'react-router';

import { cx, HeroCard, type LinkComponent, Picture, pictureToImageSet } from '@jod/design-system';
import { JodOpenInNew } from '@jod/design-system/icons';

import palveluhakemistoBg from '@/../assets/palveluhakemisto.jpg?preset=bg';
import heroSrc1 from '@/../assets/yksilo-hero-1.jpg?preset=hero';
import heroSrc2 from '@/../assets/yksilo-hero-2.jpg?preset=hero';
import heroSrc3 from '@/../assets/yksilo-hero-3.jpg?preset=hero';
import heroSrc4 from '@/../assets/yksilo-hero-4.jpg?preset=hero';
import { HowToUse } from '@/components/HowToUse/HowToUse';
import { NavLinkBasedOnAuth } from '@/components/NavMenu/NavLinkBasedOnAuth';
import { useIsLoggedIn } from '@/stores/useSessionManagerStore';
import { getLinkTo } from '@/utils/routeUtils';

const heroImages = [heroSrc1, heroSrc2, heroSrc3, heroSrc4];

// The hero rotates weekly; the server and the client loaders share this, so the HTML has the image the browser shows.
const getHeroIndex = () => ({ heroIndex: Math.floor(Date.now() / (7 * 24 * 60 * 60 * 1000)) % heroImages.length });

export const loader = getHeroIndex;

export const clientLoader = getHeroIndex;

interface ContainerProps {
  className?: string;
  children?: React.ReactNode;
}

const FullWidthContainer = ({ className = '', style, children }: ContainerProps & { style?: React.CSSProperties }) => (
  <div className={cx(['flex', 'justify-start', 'py-8', className])} style={style}>
    <div className="mx-auto w-[1092px] px-5 sm:px-6 xl:px-0">{children}</div>
  </div>
);

const CardContainer = ({ className = '', children }: ContainerProps) => {
  return (
    <div
      className={cx([
        'mx-auto',
        'max-w-[1092px]',
        'px-5',
        'sm:px-6',
        'xl:px-0',
        'relative',
        'flex',
        'flex-col',
        'lg:grid',
        'lg:grid-cols-2',
        'gap-6',
        'lg:gap-8',
        className,
      ])}
    >
      {children}
    </div>
  );
};

const AuthNavLink = (shouldLogin: boolean, path?: string) => {
  const Cmp = ({ to, className, children, testId }: LinkComponent & { to: To; testId?: string }) => (
    <NavLinkBasedOnAuth to={to ?? path} className={className} shouldLogin={shouldLogin} testId={testId}>
      {children}
    </NavLinkBasedOnAuth>
  );
  Cmp.displayName = 'AuthNavLink';
  return Cmp;
};

const Home = () => {
  const {
    t,
    i18n: { language },
  } = useTranslation();

  const isLoggedIn = useIsLoggedIn();

  const { heroIndex } = useLoaderData<typeof loader>();

  const toolLink = `/${language}/${t('slugs.tool.index')}`;

  return (
    <main role="main" className="mx-auto w-full max-w-(--breakpoint-xl) bg-white" id="jod-main" data-testid="home-page">
      <title>{t('my-competence-path')}</title>

      {/* The card sits in a row sized to a third of its height and grows upwards, so it overlaps the hero by two thirds. */}
      <div className="mb-6 grid grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,.33333fr)] lg:mb-8">
        <div>
          <Picture
            picture={heroImages[heroIndex]}
            alt=""
            role="none"
            loading="eager"
            fetchPriority="high"
            sizes="1440px"
            className="pointer-events-none h-[calc(100svh-68px)] w-(--breakpoint-xl) touch-none object-cover object-[72%_50%] select-none sm:h-[617px] sm:object-[71%_50%] md:object-[67%_50%] lg:object-[60%_50%] xl:object-[50%_50%]"
            testId="home-hero"
          />
        </div>
        <CardContainer className="self-end">
          <HeroCard
            title={t('home.hero-title')}
            titleLevel={1}
            titleClassName="focus:outline-0"
            content={t('home.hero-content')}
            backgroundColor="var(--ds-color-primary-1-dark-2)"
            testId="home-hero-card-1"
          />
        </CardContainer>
      </div>
      <CardContainer className="mb-6 lg:mb-8">
        <HeroCard
          buttonLabel={t('home.explore-opportunities')}
          content={t('home.card-1-content')}
          linkComponent={({ to, className, children, testId }: LinkComponent & { to: To; testId?: string }) => (
            <Link to={to} className={className} data-testid={testId}>
              {children}
            </Link>
          )}
          size="sm"
          title={t('home.card-1-title')}
          to={toolLink}
          textColor="var(--ds-color-primary-gray)"
          backgroundColor="var(--ds-color-primary-1-light-2)"
          testId="home-hero-card-2"
        />
        <HeroCard
          buttonLabel={isLoggedIn ? t('profile.banner.link-text.logged-in') : t('home.create-own-profile')}
          content={isLoggedIn ? t('profile.banner.description.logged-in') : t('home.card-2-content')}
          linkComponent={AuthNavLink(!isLoggedIn)}
          size="sm"
          title={isLoggedIn ? t('profile.banner.title.logged-in') : t('home.card-2-title')}
          to={t('slugs.profile.index')}
          textColor="var(--ds-color-primary-gray)"
          backgroundColor="var(--ds-color-primary-1-light-1)"
          testId="home-hero-card-3"
        />
      </CardContainer>

      <div
        className={cx([
          'flex',
          'flex-col',
          'mx-auto',
          'max-w-[1092px]',
          'py-7',
          'px-5 sm:px-6 xl:px-0',
          'mb-10 lg:mb-[80px]',
          'md:pb-0',
          'gap-5 lg:gap-7',
        ])}
      >
        <h2 className="max-w-[716px] text-heading-1-mobile sm:text-heading-1">{t('home.how-to-use.title')}</h2>
        <div className="flex flex-col gap-7 lg:flex-row lg:gap-8">
          <div className="font-arial text-body-md text-primary-gray">
            <p>{t('home.how-to-use.description-1')}</p>
            <ul className="ml-6 list-disc">
              <li>{t('home.how-to-use.list-item-1')}</li>
              <li>{t('home.how-to-use.list-item-2')}</li>
              <li>{t('home.how-to-use.list-item-3')}</li>
            </ul>
            <p className="mt-6">{t('home.how-to-use.description-2')}</p>
          </div>
          <div>
            <HowToUse />
          </div>
        </div>
      </div>

      <FullWidthContainer
        className="bg-(image:--palveluhakemisto-bg) bg-cover bg-[50%_50%]"
        style={{ '--palveluhakemisto-bg': pictureToImageSet(palveluhakemistoBg) } as React.CSSProperties}
      >
        <div className="max-w-2xl">
          <HeroCard
            size="sm"
            content={t('home.personal-guidance.content')}
            title={t('home.personal-guidance.title')}
            buttonLabel={t('home.personal-guidance.link-text')}
            to={t('common:navigation.extra.palveluhakemisto.url')}
            backgroundColor="var(--ds-color-primary-2-dark)"
            linkComponent={getLinkTo(t('common:navigation.extra.palveluhakemisto.url'), {
              useAnchor: true,
              target: '_blank',
            })}
            buttonIcon={<JodOpenInNew ariaLabel={t('common:external-link')} />}
          />
        </div>
      </FullWidthContainer>
    </main>
  );
};

export default Home;
