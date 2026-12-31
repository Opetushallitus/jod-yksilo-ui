import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { createRequestHandler } from 'react-router';
import * as build from 'virtual:react-router/server-build';

import { toRequest, toResult } from './functionUrl';

// Re-exported so that `vite preview` can load `dist/server/index.js` as an ordinary server build.
export * from 'virtual:react-router/server-build';

const handleRequest = createRequestHandler(build, 'production');

export const handler = async (event: APIGatewayProxyEventV2): Promise<APIGatewayProxyStructuredResultV2> =>
  toResult(await handleRequest(toRequest(event)));
