import React from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router';
import { useShallow } from 'zustand/shallow';

import { SearchBar as DsSearchBar } from '@jod/design-system';

import { useSearchStore } from '@/stores/useSearchStore';

export const SearchBar = ({
  scrollRef,
  showMinLengthError = false,
}: {
  scrollRef: React.RefObject<HTMLDivElement | null>;
  showMinLengthError?: boolean;
}) => {
  const {
    t,
    i18n: { language },
  } = useTranslation();
  const navigate = useNavigate();
  const [hasSubmitError, setHasSubmitError] = React.useState(showMinLengthError);
  const { search, setQuery, query } = useSearchStore(
    useShallow((state) => ({
      search: state.search,
      setQuery: state.setQuery,
      query: state.query,
    })),
  );
  const onSubmit = (value: string) => {
    const trimmedQuery = value.trim();
    if (trimmedQuery.length < 3) {
      setHasSubmitError(true);
      return;
    }

    setHasSubmitError(false);
    const queryParams = new URLSearchParams();
    queryParams.set('q', trimmedQuery);
    void navigate(`/${language}/${t('slugs.search')}?${queryParams.toString()}`);
    void search(trimmedQuery);
  };
  return (
    <div className="mb-5 scroll-m-11" ref={scrollRef}>
      <DsSearchBar
        value={query}
        onChange={(value) => {
          setQuery(value);
          setHasSubmitError(false);
        }}
        onSubmit={onSubmit}
        placeholder={t('search.search-placeholder')}
        searchLabel={t('search.search')}
        clearLabel={t('search.clear')}
        errorMessage={hasSubmitError ? t('search.min-length', { count: 3, minLength: 3 }) : undefined}
        serviceVariant="yksilo"
        testId="searchbar"
      />
    </div>
  );
};
