import type { Middleware } from 'openapi-fetch';

import {
  isSessionExpiredState,
  storeHasActiveYksiloSession,
  useSessionManagerStore,
} from '@/stores/useSessionManagerStore';
import { useSuosikitStore } from '@/stores/useSuosikitStore';
import { useToolStore } from '@/stores/useToolStore';

import { unregisterCsrfMiddleware } from './csrf';

const IGNORED_403_SUFFIXES = ['/api/profiili/yksilo', '/api/integraatiot/koski/koulutukset'] as const;

const getResponsePathname = (url: string) => {
  try {
    return new URL(url, globalThis.location.origin).pathname;
  } catch {
    return url;
  }
};

// CloudFront serves public responses from its cache and never forwards the session cookie with them
const isPublicResponse = (response: Response) => /\bpublic\b/.test(response.headers.get('Cache-Control') ?? '');

// Clone, because openapi-fetch still reads the body
const readErrorCode = async (response: Response): Promise<unknown> => {
  try {
    const body: unknown = await response.clone().json();
    return body && typeof body === 'object' && 'errorCode' in body ? body.errorCode : undefined;
  } catch {
    return undefined;
  }
};

const isIgnored403 = (url: string) => {
  const pathname = getResponsePathname(url);
  return IGNORED_403_SUFFIXES.some((suffix) => pathname.endsWith(suffix));
};

export const sessionExpiredMiddleware: Middleware = {
  async onResponse({ response }) {
    const state = useSessionManagerStore.getState();
    const { status, extendSession, expireSession } = state;

    if (
      response.status >= 200 &&
      response.status < 300 &&
      !isSessionExpiredState(status) &&
      storeHasActiveYksiloSession(state) &&
      !isPublicResponse(response)
    ) {
      await extendSession();
    }

    if (response.status === 403 && !isIgnored403(response.url)) {
      if ((await readErrorCode(response)) === 'AUTHENTICATION_FAILURE') {
        useSessionManagerStore.getState().resetYksiloContextRequest();
        unregisterCsrfMiddleware();
        useToolStore.getState().reset();
        useSuosikitStore.getState().reset();
        await expireSession('server-403');
      }
    }

    return response;
  },
};
