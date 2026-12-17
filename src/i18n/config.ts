import i18n, { type InitOptions, type Resource } from 'i18next';
import { initReactI18next } from 'react-i18next';

import commonEn from './common/en.json';
import commonFi from './common/fi.json';
import commonSv from './common/sv.json';
import yksiloEn from './yksilo/en.json';
import yksiloFi from './yksilo/fi.json';
import yksiloSv from './yksilo/sv.json';

export const LANGUAGE_VALUES = ['fi', 'sv', 'en'] as const;
export type LanguageValue = (typeof LANGUAGE_VALUES)[number];
export type LangCode = 'fi' | 'sv' | 'en';
export const supportedLanguageCodes: LangCode[] = ['fi', 'sv', 'en'];
export const defaultLang = 'fi';

export const namespaces = ['yksilo', 'common'];
export const TRANSLATION_REQUEST_TIMEOUT_MS = 3000;

export const langLabels = {
  en: 'In English',
  fi: 'Suomeksi',
  sv: 'På svenska',
};

const bundledResources: Record<string, Resource> = {
  en: { common: commonEn, yksilo: yksiloEn },
  fi: { common: commonFi, yksilo: yksiloFi },
  sv: { common: commonSv, yksilo: yksiloSv },
};

void i18n.use(initReactI18next).init({
  lng: defaultLang,
  ns: namespaces,
  defaultNS: 'yksilo',
  supportedLngs: supportedLanguageCodes,
  fallbackLng: defaultLang,
  resources: bundledResources,
  // Initialize synchronously, so that the server and the client render and hydrate without waiting.
  initAsync: false,
  interpolation: { escapeValue: false },
  returnEmptyString: false,
  saveMissing: false,
  showSupportNotice: false,
  react: {
    // Re-render when the remote translations are added after hydration.
    bindI18nStore: 'added',
  },
} as InitOptions);

export const getLanguageFromPath = (pathname: string) => {
  const lng = pathname.split('/')[2] as LangCode;
  return supportedLanguageCodes.includes(lng) ? lng : defaultLang;
};

// The remote translations win over the bundled ones, and a failed or slow request leaves the bundled ones in use.
export const loadRemoteTranslations = (
  languages: LangCode[] = supportedLanguageCodes,
  timeoutMs = TRANSLATION_REQUEST_TIMEOUT_MS,
) =>
  Promise.all(
    languages.flatMap((lng) =>
      namespaces.map(async (ns) => {
        try {
          const response = await fetch(`/i18n/${ns}/${lng}.json`, {
            signal: AbortSignal.timeout(timeoutMs),
          });
          if (response.ok) {
            i18n.addResourceBundle(lng, ns, await response.json(), true, true);
          }
        } catch {
          // Keep the bundled translations.
        }
      }),
    ),
  );

export default i18n;
