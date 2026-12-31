import { type ClientLoaderFunction, type MiddlewareFunction, replace } from 'react-router';

import { withYksiloContext } from '@/auth';
import i18n, { defaultLang, type LangCode, supportedLanguageCodes } from '@/i18n/config';

export const clientMiddleware: MiddlewareFunction[] = [
  async ({ params: { lng } }, next) => {
    if (!supportedLanguageCodes.includes(lng as LangCode)) {
      throw replace(`/${defaultLang}`);
    }

    // Change language if it is different from the current language
    if (lng !== i18n.language) {
      await i18n.changeLanguage(lng);
    }

    return next();
  },
];

// The server renders without a user, so the session is read in the browser after hydration.
export const clientLoader = Object.assign(
  withYksiloContext(({ context }) => context, false) satisfies ClientLoaderFunction,
  { hydrate: true as const },
);
