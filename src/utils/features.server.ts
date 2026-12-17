import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { fetchFromSite } from '@/api/fetch.server';

import { features } from './features';

const CACHE_TTL_MS = 60_000;
const REQUEST_TIMEOUT_MS = 3000;

let loaded: Promise<void> | undefined;
let expiresAt = 0;

const readFeatures = async (): Promise<Record<string, boolean>> => {
  if (process.env.SITE_URL) {
    const response = await fetchFromSite('/yksilo/config/features.json', REQUEST_TIMEOUT_MS);
    if (!response.ok) {
      throw new Error(response.statusText);
    }
    return response.json();
  }
  // Dev and preview have no site to ask; the repo file is what the dev server serves to the browser too.
  return JSON.parse(await readFile(join(process.cwd(), 'config', 'features.json'), 'utf-8'));
};

/** Fills the flags for server rendering. A failed refresh keeps the last good flags; with none, all stay off. */
export const loadServerFeatures = () => {
  if (!loaded || Date.now() >= expiresAt) {
    expiresAt = Date.now() + CACHE_TTL_MS;
    loaded = readFeatures().then(
      (result) => void Object.assign(features, result),
      () => {},
    );
  }
  return loaded;
};
