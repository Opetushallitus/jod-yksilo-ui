const USER_AGENT = 'jod-yksilo-ssr';
/** GETs a path of this site, e.g. `/yksilo/api/tyomahdollisuudet/{id}`. */
export const fetchFromSite = async (path: string, timeoutMs: number) => {
  const siteUrl = process.env.SITE_URL;
  if (!siteUrl) {
    throw new Error('SITE_URL is not set');
  }
  return fetch(new URL(path, siteUrl), {
    headers: { 'User-Agent': USER_AGENT },
    signal: AbortSignal.timeout(timeoutMs),
  });
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const API_TIMEOUT_MS = 5000;

/**
 * Fetches the detail of an active opportunity. Gives the HTTP status of the page instead when it has no content:
 * 404 for a missing, inactive or malformed id, and 503 when the API fails.
 */
export const fetchActiveOpportunity = async <T extends { aktiivinen?: boolean }>(
  path: 'tyomahdollisuudet' | 'koulutusmahdollisuudet',
  id?: string,
): Promise<T | 404 | 503> => {
  if (!id || !UUID.test(id)) {
    return 404;
  }
  try {
    const response = await fetchFromSite(`/yksilo/api/${path}/${id}`, API_TIMEOUT_MS);
    if (response.status === 404 || response.status === 400) {
      return 404;
    }
    if (!response.ok) {
      return 503;
    }
    const opportunity = (await response.json()) as T;
    return opportunity.aktiivinen === false ? 404 : opportunity;
  } catch {
    return 503;
  }
};
