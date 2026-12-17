import { fetchWithTimeout } from '@/api/fetch.server';

import i18n, { type LangCode, namespaces, TRANSLATION_REQUEST_TIMEOUT_MS } from './config';

const CACHE_TTL_MS = 60_000;

interface CacheEntry {
  fetchedAt: number;
  bundle: Promise<object | undefined>;
}

const cache = new Map<string, CacheEntry>();

// A failed request keeps the last good bundle, and nothing is requested again before the TTL ends.
const getBundle = (lng: LangCode, ns: string) => {
  const key = `${lng}/${ns}`;
  const cached = cache.get(key);
  if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    return cached.bundle;
  }
  const bundle = fetchWithTimeout(`${process.env.TRANSLATIONS_URL}/${ns}/${lng}.json`, TRANSLATION_REQUEST_TIMEOUT_MS)
    .then((response) =>
      response.ok ? (response.json() as Promise<object>) : Promise.reject(new Error(response.statusText)),
    )
    .catch((error) => {
      console.warn(`Failed to load the ${key} translations`, error);
      return cached?.bundle;
    });
  cache.set(key, { fetchedAt: Date.now(), bundle });
  return bundle;
};

// The request gets its own copy of the resource store, so the Tolgee texts never reach the singleton or other requests.
export const createRequestI18n = async (lng: LangCode) => {
  const instance = i18n.cloneInstance({ lng, forkResourceStore: true });
  if (process.env.TRANSLATIONS_URL) {
    await Promise.all(
      namespaces.map(async (ns) => {
        const bundle = await getBundle(lng, ns);
        if (bundle) {
          instance.addResourceBundle(lng, ns, bundle, true, true);
        }
      }),
    );
  }
  return instance;
};
