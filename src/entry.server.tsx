import { renderToReadableStream } from 'react-dom/server';
import { I18nextProvider } from 'react-i18next';
import { type EntryContext, ServerRouter } from 'react-router';

import { getLanguageFromPath } from './i18n/config';
import { createRequestI18n } from './i18n/server';

export default async function handleRequest(
  request: Request,
  responseStatusCode: number,
  responseHeaders: Headers,
  routerContext: EntryContext,
) {
  // A request must not change the shared i18n singleton, because requests run concurrently on one instance.
  const i18n = await createRequestI18n(getLanguageFromPath(new URL(request.url).pathname));

  const body = await renderToReadableStream(
    <I18nextProvider i18n={i18n}>
      <ServerRouter context={routerContext} url={request.url} />
    </I18nextProvider>,
    {
      onError(error) {
        responseStatusCode = 500;
        console.error(error);
      },
    },
  );
  // The whole page must be in the HTML, because the crawlers do not run scripts.
  await body.allReady;

  responseHeaders.set('Content-Type', 'text/html');
  if (responseStatusCode === 200 || responseStatusCode === 404) {
    // The opportunity pages follow the API's cache time, which the Lambda's own cache copies.
    const isOpportunity = routerContext.staticHandlerContext.matches.some(
      ({ route }) => (routerContext.routeModules[route.id]?.handle as { type?: string } | undefined)?.type,
    );
    responseHeaders.set(
      'Cache-Control',
      `public, max-age=0, s-maxage=${isOpportunity ? 3600 : 300}, stale-while-revalidate=60, stale-if-error=86400`,
    );
  }
  return new Response(body, { headers: responseHeaders, status: responseStatusCode });
}
