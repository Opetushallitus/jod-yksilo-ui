import { type MiddlewareFunction, redirect } from 'react-router';

import { defaultLang, type LangCode, supportedLanguageCodes } from '@/i18n/config';
import { createRequestI18n } from '@/i18n/server';
import { loadServerFeatures } from '@/utils/features.server';

// Runs before the loaders, which read the flags and the codesets, and warms the request's Tolgee texts for the render.
export const middleware: MiddlewareFunction[] = [
  async ({ params: { lng } }, next) => {
    if (!supportedLanguageCodes.includes(lng as LangCode)) {
      throw redirect(`/yksilo/${defaultLang}`);
    }
    await Promise.all([loadServerFeatures(), createRequestI18n(lng as LangCode)]);
    return next();
  },
];
