import type { TFunction } from 'i18next';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { UIMatch, useMatches } from 'react-router';

import { type BreadcrumbItem, Breadcrumb as DSBreadCrumb } from '@jod/design-system';

import type { LoaderData as EducationOpportunityData } from '@/routes/EducationOpportunity/loader';
import type { LoaderData as JobOpportunityData } from '@/routes/JobOpportunity/loader';
import { getLocalizedText } from '@/utils';

import { BreadcrumbLink } from '../BreadcrumbLink/BreadcrumbLink';

interface YksiloHandle {
  title?: (t: TFunction) => string;
  type?: string;
}

const subscribeNothing = () => () => {};

const getFrom = (): 'tool' | 'favorite' | 'path' | 'goal' | 'search' => globalThis.history.state?.usr?.from ?? 'tool';

const getDefaultFrom = () => 'tool' as const;

const useTypedMatches = () => useMatches() as UIMatch<unknown, YksiloHandle>[];

// Some profile subpages live under the competences URL segment without producing a parent route match.
// Inject the missing "Osaamiset" crumb
const injectProfileCompetencesParent = (
  items: BreadcrumbItem[],
  language: string,
  t: (key: string) => string,
  matches: UIMatch<unknown, YksiloHandle>[],
) => {
  const PROFILE_COMPETENCES_ROUTE_ID = '{slugs.profile.competences}';

  const competencesRouteIndex = matches.findIndex(
    (match) =>
      match.id.includes(PROFILE_COMPETENCES_ROUTE_ID) && match.id !== `${PROFILE_COMPETENCES_ROUTE_ID}|${language}`,
  );

  if (competencesRouteIndex < 0) {
    return items;
  }

  const profileIndex = items.findIndex((item) => item.label === t('profile.index'));
  const hasCompetencesCrumb = items.some((item) => item.label === t('profile.competences.title'));

  if (profileIndex < 0 || hasCompetencesCrumb) {
    return items;
  }

  const competencesPath = `/${language}/${t('slugs.profile.index')}/${t('slugs.profile.competences')}`;
  const nextItems = [...items];
  nextItems.splice(profileIndex + 1, 0, {
    label: t('profile.competences.title'),
    to: competencesPath,
  });

  return nextItems;
};

export const Breadcrumb = () => {
  const matches = useTypedMatches();
  const {
    t,
    i18n: { language },
  } = useTranslation();
  // The navigation state is not known when the page is rendered on the server.
  const from = React.useSyncExternalStore(subscribeNothing, getFrom, getDefaultFrom);

  const validMatches = matches.filter((m) => m.handle?.title || m.id === 'lng' || m.handle?.type);
  const opportunity = validMatches.find(
    (item) => item.handle?.type && ['jobOpportunity', 'educationOpportunity'].includes(item.handle.type),
  );

  /**
   * Gets the parent breadcrumbs for the opportunity based on the "from" parameter from state
   * @returns Breadcrumb items array
   */
  const getOpportunityParents = (): BreadcrumbItem[] => {
    const profileIndex: BreadcrumbItem = {
      label: t('profile.index'),
      to: `/${language}/${t('slugs.profile.index')}`,
    };

    if (from === 'tool') {
      return [{ label: t('tool.title'), to: `/${language}/${t('slugs.tool.index')}` }];
    } else if (from === 'search') {
      return [{ label: t('search.title'), to: `/${language}/${t('slugs.search')}` }];
    } else if (from === 'favorite') {
      return [
        profileIndex,
        {
          label: t('profile.favorites.title'),
          to: `/${language}/${t('slugs.profile.index')}/${t('slugs.profile.favorites')}`,
        },
      ];
    } else if (from === 'goal') {
      return [
        profileIndex,
        {
          label: t('profile.my-goals.title'),
          to: `/${language}/${t('slugs.profile.index')}/${t('slugs.profile.goals')}`,
        },
      ];
    } else {
      return [];
    }
  };

  let items: BreadcrumbItem[];
  // Opportunities need some special handling
  if (opportunity) {
    const loaderData = opportunity.loaderData as JobOpportunityData & EducationOpportunityData;
    const title =
      opportunity.handle?.type === 'jobOpportunity'
        ? loaderData?.tyomahdollisuus?.otsikko
        : loaderData?.koulutusmahdollisuus?.otsikko;
    items = [
      { label: t('front-page'), to: `/${language}` },
      ...getOpportunityParents(),
      { label: getLocalizedText(title, language) },
    ];
  } else {
    const mappedItems = validMatches.map((match) => ({
      label: match.id === 'lng' ? t('front-page') : (match.handle?.title?.(t) ?? ''),
      to: match.pathname,
    }));
    items = injectProfileCompetencesParent(mappedItems, language, t, validMatches);
  }

  return (
    <DSBreadCrumb
      items={items}
      serviceVariant="yksilo"
      linkComponent={BreadcrumbLink}
      testId="breadcrumb"
      ariaLabel={t('common:breadcrumb')}
    />
  );
};
