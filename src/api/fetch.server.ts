const USER_AGENT = 'jod-yksilo-ssr';
const get = (url: string, signal: AbortSignal) => fetch(url, { headers: { 'User-Agent': USER_AGENT }, signal });

export const fetchWithTimeout = (url: string, timeoutMs: number) => get(url, AbortSignal.timeout(timeoutMs));

/** GETs a path of the API, e.g. `/yksilo/api/tyomahdollisuudet/{id}`, and retries a network error or a 5xx once. */
export const fetchFromApi = async (path: string, timeoutMs: number) => {
  const apiUrl = process.env.API_URL;
  if (!apiUrl) {
    throw new Error('API_URL is not set');
  }
  // Both attempts share the timeout, so that a retry cannot outlast the Lambda's own timeout.
  const signal = AbortSignal.timeout(timeoutMs);
  const response = await get(`${apiUrl}${path}`, signal).catch(() => undefined);
  if (response && response.status < 500) {
    return response;
  }
  await response?.body?.cancel();
  return get(`${apiUrl}${path}`, signal);
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const API_TIMEOUT_MS = 5000;

/** Fetches an active opportunity, or gives 404 when there is none with the id and 503 when the API fails. */
export const fetchActiveOpportunity = async <T extends { aktiivinen?: boolean }>(
  path: 'tyomahdollisuudet' | 'koulutusmahdollisuudet',
  id?: string,
): Promise<T | 404 | 503> => {
  if (!id || !UUID.test(id)) {
    return 404;
  }
  try {
    const response = await fetchFromApi(`/yksilo/api/${path}/${id}`, API_TIMEOUT_MS);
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
