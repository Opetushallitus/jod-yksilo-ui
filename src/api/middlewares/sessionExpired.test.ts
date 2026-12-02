import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const state = {
  status: 'authenticated',
  extendSession: vi.fn<() => Promise<void>>(),
  expireSession: vi.fn<() => Promise<void>>(),
  resetYksiloContextRequest: vi.fn(),
};

const storeHasActiveYksiloSessionMock = vi.fn();
const unregisterCsrfMiddleware = vi.fn();
const resetToolStore = vi.fn();
const resetSuosikitStore = vi.fn();

vi.mock('@/stores/useSessionManagerStore', () => ({
  useSessionManagerStore: {
    getState: () => state,
  },
  isSessionExpiredState: (status: string) => status === 'expired',
  storeHasActiveYksiloSession: (...args: unknown[]) => storeHasActiveYksiloSessionMock(...args),
}));

vi.mock('./csrf', () => ({
  unregisterCsrfMiddleware: () => unregisterCsrfMiddleware(),
}));

vi.mock('@/stores/useToolStore', () => ({
  useToolStore: {
    getState: () => ({
      reset: () => resetToolStore(),
    }),
  },
}));

vi.mock('@/stores/useSuosikitStore', () => ({
  useSuosikitStore: {
    getState: () => ({
      reset: () => resetSuosikitStore(),
    }),
  },
}));

import { sessionExpiredMiddleware } from './sessionExpired';

const forbidden = (url: string, body: object | string) => {
  const response = new Response(typeof body === 'string' ? body : JSON.stringify(body), { status: 403 });
  Object.defineProperty(response, 'url', { value: url });
  return response;
};

describe('sessionExpiredMiddleware', () => {
  beforeEach(() => {
    state.status = 'authenticated';
    state.extendSession.mockReset();
    state.extendSession.mockResolvedValue();
    state.expireSession.mockReset();
    state.expireSession.mockResolvedValue();
    state.resetYksiloContextRequest.mockReset();
    storeHasActiveYksiloSessionMock.mockReset();
    unregisterCsrfMiddleware.mockReset();
    resetToolStore.mockReset();
    resetSuosikitStore.mockReset();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('extends session on 2xx only when active session exists', async () => {
    storeHasActiveYksiloSessionMock.mockReturnValue(true);

    await sessionExpiredMiddleware.onResponse?.({
      response: { status: 200, url: 'https://example.test/yksilo/api/foo' },
    } as never);

    expect(state.extendSession).toHaveBeenCalledOnce();
  });

  it('does not extend session on 2xx when active session is missing', async () => {
    storeHasActiveYksiloSessionMock.mockReturnValue(false);

    await sessionExpiredMiddleware.onResponse?.({
      response: { status: 200, url: 'https://example.test/yksilo/api/foo' },
    } as never);

    expect(state.extendSession).not.toHaveBeenCalled();
  });

  it('ignores configured 403 endpoints even with query parameters', async () => {
    storeHasActiveYksiloSessionMock.mockReturnValue(true);

    await sessionExpiredMiddleware.onResponse?.({
      response: forbidden('https://example.test/yksilo/api/profiili/yksilo?refresh=true', {
        errorCode: 'AUTHENTICATION_FAILURE',
      }),
    } as never);

    expect(state.expireSession).not.toHaveBeenCalled();
    expect(state.resetYksiloContextRequest).not.toHaveBeenCalled();
    expect(unregisterCsrfMiddleware).not.toHaveBeenCalled();
  });

  it('expires and clears state on non-ignored 403', async () => {
    storeHasActiveYksiloSessionMock.mockReturnValue(true);

    await sessionExpiredMiddleware.onResponse?.({
      response: forbidden('https://example.test/yksilo/api/profiili/tavoitteet', {
        errorCode: 'AUTHENTICATION_FAILURE',
      }),
    } as never);

    expect(state.resetYksiloContextRequest).toHaveBeenCalledOnce();
    expect(unregisterCsrfMiddleware).toHaveBeenCalledOnce();
    expect(resetToolStore).toHaveBeenCalledOnce();
    expect(resetSuosikitStore).toHaveBeenCalledOnce();
    expect(state.expireSession).toHaveBeenCalledWith('server-403');
  });

  it('does not expire session on 403 without AUTHENTICATION_FAILURE', async () => {
    storeHasActiveYksiloSessionMock.mockReturnValue(true);

    await sessionExpiredMiddleware.onResponse?.({
      response: forbidden('https://example.test/yksilo/api/profiili/tavoitteet', {
        errorCode: 'FORBIDDEN',
      }),
    } as never);

    expect(state.expireSession).not.toHaveBeenCalled();
    expect(state.resetYksiloContextRequest).not.toHaveBeenCalled();
    expect(unregisterCsrfMiddleware).not.toHaveBeenCalled();
  });

  it('leaves the 403 error body readable for the caller', async () => {
    storeHasActiveYksiloSessionMock.mockReturnValue(true);

    const response = await sessionExpiredMiddleware.onResponse?.({
      response: forbidden('https://example.test/yksilo/api/integraatiot/koski/koulutukset', {
        errorCode: 'PERMISSION_REQUIRED',
      }),
    } as never);

    await expect((response as Response).json()).resolves.toEqual({ errorCode: 'PERMISSION_REQUIRED' });
    expect(state.expireSession).not.toHaveBeenCalled();
  });

  it.each(['<html>Request blocked</html>', ''])('passes on a 403 whose body is not JSON: %j', async (body) => {
    storeHasActiveYksiloSessionMock.mockReturnValue(true);

    const response = await sessionExpiredMiddleware.onResponse?.({
      response: forbidden('https://example.test/yksilo/api/profiili/tavoitteet', body),
    } as never);

    await expect((response as Response).text()).resolves.toBe(body);
    expect(state.expireSession).not.toHaveBeenCalled();
  });
});
