import type { TFunction } from 'i18next';
import React from 'react';
import { useTranslation } from 'react-i18next';
import type { LoaderFunctionArgs } from 'react-router';
import { useLoaderData } from 'react-router';

import { IconHeading, MainLayout, useMediaQueries } from '@jod/design-system';
import { JodSearch } from '@jod/design-system/icons';

import { Breadcrumb } from '@/components';
import { HydrateFallback } from '@/routes/Root/HydrateFallback';
import NoMatch from '@/routes/Root/NoMatch';
import { isFeatureEnabled } from '@/utils/features';

import { InfoCards } from './InfoCards';
import loader from './loader';
import type { LoaderData } from './loader';
import { SearchResults } from './Results';
import { SearchBar } from './Searchbar';
import { SearchFilters } from './SearchFilters';

const Search = () => {
  const { t } = useTranslation();
  const { query, showMinLengthError } = useLoaderData<LoaderData>();
  const { sm } = useMediaQueries();
  const scrollRef = React.useRef<HTMLDivElement>(null);

  return (
    <MainLayout
      breadcrumbComponent={<Breadcrumb />}
      navChildren={
        <div className="flex flex-col gap-6">
          <SearchFilters />
          <InfoCards />
        </div>
      }
      testId="search"
    >
      <div className="px-5 sm:px-6 lg:pr-0 lg:pl-6">
        <IconHeading icon={<JodSearch className="text-white" />} title={t('search.title')} testId="search-title" />
        <title>{t('search.title')}</title>
        <p className="mb-6 max-w-[700px] text-body-lg-mobile sm:text-body-lg">{t('search.description')}</p>
        <SearchBar key={query} scrollRef={scrollRef} showMinLengthError={showMinLengthError} />
        <SearchResults scrollRef={scrollRef} />
        {!sm && (
          <div className="mt-6">
            <InfoCards />
          </div>
        )}
      </div>
    </MainLayout>
  );
};

const SearchRoute = () => (isFeatureEnabled('MAHDOLLISUUDET_HAKU') ? <Search /> : <NoMatch />);

export default SearchRoute;

// The flag is read in the browser, so the route always exists and shows the not found page when the flag is off.
export const clientLoader = (args: LoaderFunctionArgs) =>
  isFeatureEnabled('MAHDOLLISUUDET_HAKU') ? loader(args) : null;

export { HydrateFallback };

export const handle = { title: (t: TFunction) => t('search.title') };
