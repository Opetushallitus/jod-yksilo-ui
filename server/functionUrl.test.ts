import type { APIGatewayProxyEventV2 } from 'aws-lambda';
import { describe, expect, it } from 'vitest';

import { toRequest, toResult } from './functionUrl';

describe('Function URL mapping', () => {
  it('maps the event to a request', () => {
    const request = toRequest({
      rawPath: '/yksilo/fi/tyomahdollisuus/1',
      rawQueryString: '_routes=routes%2Flng',
      headers: { accept: 'text/html' },
      requestContext: { domainName: 'abc.lambda-url.eu-west-1.on.aws', http: { method: 'GET' } },
    } as unknown as APIGatewayProxyEventV2);

    expect(request.method).toBe('GET');
    expect(request.url).toBe(
      'https://abc.lambda-url.eu-west-1.on.aws/yksilo/fi/tyomahdollisuus/1?_routes=routes%2Flng',
    );
    expect(request.headers.get('accept')).toBe('text/html');
  });

  it('maps the response to a result with the cookies separate', async () => {
    const headers = new Headers({ Location: '/fi' });
    headers.append('Set-Cookie', 'a=1');
    headers.append('Set-Cookie', 'b=2');

    const result = await toResult(new Response('body', { status: 302, headers }));

    expect(result).toMatchObject({
      statusCode: 302,
      headers: { location: '/fi' },
      cookies: ['a=1', 'b=2'],
      body: 'body',
    });
  });
});
