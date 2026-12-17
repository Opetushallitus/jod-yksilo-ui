import React from 'react';
import { useTranslation } from 'react-i18next';
import { generatePath, useMatches, useParams, useSearchParams } from 'react-router';

const subscribeNothing = () => () => {};

const getTrue = () => true;

const getFalse = () => false;

export const useLocalizedRoutes = () => {
  const matches = useMatches();
  const params = useParams();
  const { t } = useTranslation();
  const [searchParams] = useSearchParams();
  // The server never sees the query, so the links get it only after hydration.
  const hydrated = React.useSyncExternalStore(subscribeNothing, getTrue, getFalse);

  // Generate localized path in given language
  const generateLocalizedPath = React.useCallback(
    (lng: string) => {
      const pathnameParts: string[] = [];
      matches.forEach((match) => {
        const { id } = match;
        if (id === 'lng') {
          // Add language to root
          pathnameParts.push(lng);
        } else if (id.includes('|')) {
          // Split id to get path
          const path = id.split('|')[0];
          // Replace path parameters with translations
          const localizedPath = path.replace(/{([^{}]*)}/g, (_m, translationKey: string) => {
            return t(translationKey, { lng });
          });
          pathnameParts.push(localizedPath);
        }
      });
      const generatedPath = generatePath(`/${pathnameParts.join('/')}`, params);
      const searchParamsString = searchParams.toString();
      const qs = hydrated && searchParamsString ? `?${searchParamsString}` : '';
      return `${generatedPath}${qs}`;
    },
    [matches, params, searchParams, hydrated, t],
  );

  return { generateLocalizedPath };
};
