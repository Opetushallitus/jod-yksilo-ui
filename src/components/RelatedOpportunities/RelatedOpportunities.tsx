import React from 'react';
import { useTranslation } from 'react-i18next';
import { useShallow } from 'zustand/shallow';

import { CardCarousel, cx, EmptyState } from '@jod/design-system';

import type { Samankaltaiset, SamankaltainenMahdollisuus } from '@/api/samankaltaiset';
import { OpportunityCard } from '@/components';
import { OpportunityCardSkeleton } from '@/components/OpportunityCard';
import { useSessionGuardedAction } from '@/hooks/useSessionGuardedAction';
import { getTypeSlug } from '@/routes/Profile/utils';
import { getMahdollisuusAlityyppi } from '@/routes/Tool/utils';
import { useIsLoggedIn } from '@/stores/useSessionManagerStore';
import { useToolStore } from '@/stores/useToolStore';
import { getLocalizedText } from '@/utils';

interface RelatedOpportunitiesProps {
  samankaltaiset: Promise<Samankaltaiset>;
  /** Type of the opportunity the similar opportunities are shown for. Its tab is the first one. */
  tyyppi: SamankaltainenMahdollisuus['mahdollisuusTyyppi'];
}

/** Minimum width of a card in the carousel. Two cards are shown side by side when there is room for them. */
const CARD_MIN_WIDTH = 340;

/** Border of the cards, which are on a white panel */
const CARD_BORDER_CLASS_NAME = 'border-2 border-border-gray shadow-border';

const LoadingIndicator = () => {
  const { t } = useTranslation();

  return (
    <div data-testid="related-opportunities-loading">
      {/* oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- <output> is not reliably exposed as a live region */}
      <div role="status" aria-live="polite" className="sr-only">
        {t('tool.updating')}
      </div>
      {/* Mimics the tabs and the panel of the loaded content, so that the layout does not jump when it is shown */}
      <div aria-hidden="true" className="flex flex-col">
        <div className="flex gap-1 px-5">
          <div className="flex min-h-9 max-w-1/2 flex-1 items-center justify-center rounded-t-md bg-white">
            <div className="animate-pulse h-4 w-2/3 rounded bg-bg-gray-2" />
          </div>
          <div className="flex min-h-9 max-w-1/2 flex-1 items-center justify-center rounded-t-md bg-bg-gray-2">
            <div className="animate-pulse h-4 w-2/3 rounded bg-white/70" />
          </div>
        </div>
        <ul className="grid gap-4 rounded-md bg-white px-3 pt-3 pb-5 md:grid-cols-2">
          <OpportunityCardSkeleton borderClassName={CARD_BORDER_CLASS_NAME} />
          <OpportunityCardSkeleton borderClassName={CARD_BORDER_CLASS_NAME} />
        </ul>
      </div>
    </div>
  );
};

type OpportunityType = SamankaltainenMahdollisuus['mahdollisuusTyyppi'];

const TABS: { type: OpportunityType; testId: string }[] = [
  { type: 'TYOMAHDOLLISUUS', testId: 'related-opportunities-tab-job' },
  { type: 'KOULUTUSMAHDOLLISUUS', testId: 'related-opportunities-tab-education' },
];

const OpportunityCarousel = ({
  opportunities,
  ammattiryhmaNimet,
}: Pick<Samankaltaiset, 'opportunities' | 'ammattiryhmaNimet'>) => {
  const { t, i18n } = useTranslation();
  const isLoggedIn = useIsLoggedIn();
  const guardedAction = useSessionGuardedAction();
  const { suosikit, toggleSuosikki } = useToolStore(
    useShallow((state) => ({ suosikit: state.suosikit, toggleSuosikki: state.toggleSuosikki })),
  );

  return opportunities.length === 0 ? (
    // The wrapper keeps the inline-flex empty state from stretching to the full width of the flex column
    <div>
      <EmptyState text={t('related-opportunities.empty')} testId="related-opportunities-empty" />
    </div>
  ) : (
    <CardCarousel
      testId="related-opportunities-carousel"
      itemWidth={CARD_MIN_WIDTH}
      stretch
      // Leaves room for the borders and the focus rings of the cards, which would be cut by the carousel otherwise
      className="-m-2 p-2"
      translations={{
        nextTrigger: t('pagination.next'),
        prevTrigger: t('pagination.previous'),
        indicator: (index) => t('pagination.itemLabel', { page: index + 1 }),
      }}
      items={opportunities.map((mahdollisuus) => ({
        id: mahdollisuus.id,
        component: (
          <div className="grid w-full min-w-0 grid-cols-1 wrap-anywhere">
            <OpportunityCard
              as="div"
              to={`/${i18n.language}/${getTypeSlug(mahdollisuus.mahdollisuusTyyppi)}/${mahdollisuus.id}`}
              isFavorite={suosikit.some((s) => s.kohdeId === mahdollisuus.id)}
              isLoggedIn={isLoggedIn}
              toggleFavorite={guardedAction(toggleSuosikki, mahdollisuus.id, mahdollisuus.mahdollisuusTyyppi)}
              name={getLocalizedText(mahdollisuus.otsikko)}
              description={getLocalizedText(mahdollisuus.tiivistelma)}
              headingLevel="h3"
              ammattiryhma={mahdollisuus.ammattiryhma}
              ammattiryhmaNimet={ammattiryhmaNimet}
              kesto={mahdollisuus.kesto}
              yleisinKoulutusala={mahdollisuus.yleisinKoulutusala}
              mahdollisuusTyyppi={mahdollisuus.mahdollisuusTyyppi}
              mahdollisuusAlityyppi={getMahdollisuusAlityyppi(mahdollisuus)}
              rateId={mahdollisuus.id}
              borderClassName={CARD_BORDER_CLASS_NAME}
            />
          </div>
        ),
      }))}
    />
  );
};

const OpportunityTabs = ({ samankaltaiset, tyyppi }: RelatedOpportunitiesProps) => {
  const { t } = useTranslation();
  const { opportunities, ammattiryhmaNimet } = React.use(samankaltaiset);
  const idPrefix = React.useId();
  const tabRefs = React.useRef<Partial<Record<OpportunityType, HTMLButtonElement | null>>>({});
  // Only the types with opportunities get a tab, so a tab is never empty
  const tabs = TABS.filter(({ type }) => opportunities.some((o) => o.mahdollisuusTyyppi === type)).sort(
    (a, b) => Number(b.type === tyyppi) - Number(a.type === tyyppi),
  );
  // The opportunities of the same type as the source opportunity come first, so the first tab is the one shown, unless
  // it has no opportunities
  const [selectedType, setSelectedType] = React.useState<OpportunityType>(
    opportunities[0]?.mahdollisuusTyyppi ?? tyyppi,
  );

  if (opportunities.length === 0) {
    return <OpportunityCarousel opportunities={[]} ammattiryhmaNimet={ammattiryhmaNimet} />;
  }

  const selectTab = (type: OpportunityType) => {
    setSelectedType(type);
    tabRefs.current[type]?.focus();
  };

  const onKeyDown = (event: React.KeyboardEvent, index: number) => {
    const targets: Record<string, number> = {
      ArrowRight: (index + 1) % tabs.length,
      ArrowLeft: (index - 1 + tabs.length) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    };
    if (event.key in targets) {
      event.preventDefault();
      selectTab(tabs[targets[event.key]].type);
    }
  };

  return (
    <div className="flex flex-col">
      <div role="tablist" aria-label={t('related-opportunities.title')} className="flex gap-1 px-5">
        {tabs.map(({ type, testId }, index) => {
          const selected = type === selectedType;
          const label = type === 'TYOMAHDOLLISUUS' ? t('job-opportunities') : t('education-opportunities');
          return (
            <button
              key={type}
              ref={(element) => {
                tabRefs.current[type] = element;
              }}
              id={`${idPrefix}-tab-${type}`}
              type="button"
              role="tab"
              aria-selected={selected}
              aria-controls={`${idPrefix}-panel-${type}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => setSelectedType(type)}
              onKeyDown={(event) => onKeyDown(event, index)}
              className={cx(
                'font-bold flex min-h-9 max-w-1/2 min-w-0 flex-1 cursor-pointer items-center justify-center rounded-t-md px-3 pt-3 pb-[9px] text-center',
                selected ? 'bg-white text-accent' : 'bg-bg-gray-2 text-primary-gray hover:underline',
              )}
              data-testid={testId}
            >
              <span className="font-semibold min-w-0 text-body-sm wrap-anywhere hyphens-auto sm:text-body-md">
                {label}
              </span>
            </button>
          );
        })}
      </div>
      {/* Every tab keeps its panel mounted, and the panels of the other tabs are only hidden, so that the carousel
          stays on the page it was on when the user returns to its tab. The state is lost when the user leaves the
          opportunity. */}
      {tabs.map(({ type }) => (
        <React.Activity key={type} mode={type === selectedType ? 'visible' : 'hidden'}>
          <div
            role="tabpanel"
            id={`${idPrefix}-panel-${type}`}
            aria-labelledby={`${idPrefix}-tab-${type}`}
            className="rounded-md bg-white px-3 pt-3 pb-5"
            data-testid={`related-opportunities-panel-${type}`}
          >
            <OpportunityCarousel
              opportunities={opportunities.filter((o) => o.mahdollisuusTyyppi === type)}
              ammattiryhmaNimet={ammattiryhmaNimet}
            />
          </div>
        </React.Activity>
      ))}
    </div>
  );
};

/**
 * Shows the similar opportunities as cards in carousels, työmahdollisuudet and koulutusmahdollisuudet on tabs of their
 * own, or an empty state when there are none. The suggestions are slow to fetch, so they are given as a promise and a
 * loading indicator is shown until they are resolved.
 */
export const RelatedOpportunities = (props: RelatedOpportunitiesProps) => {
  const { t } = useTranslation();

  return (
    <div className="mb-7 flex w-full flex-col gap-5" data-testid="related-opportunities">
      <p className="font-arial text-body-md">{t('related-opportunities.description')}</p>
      <React.Suspense fallback={<LoadingIndicator />}>
        <OpportunityTabs {...props} />
      </React.Suspense>
    </div>
  );
};
