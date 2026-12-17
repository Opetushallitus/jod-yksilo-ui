import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';

// Page requests are GET or HEAD, so there is no request body.
export const toRequest = (event: APIGatewayProxyEventV2) => {
  const { domainName, http } = event.requestContext;
  const query = event.rawQueryString ? `?${event.rawQueryString}` : '';
  return new Request(`https://${domainName}${event.rawPath}${query}`, {
    method: http.method,
    headers: event.headers as Record<string, string>,
  });
};

export const toResult = async (response: Response): Promise<APIGatewayProxyStructuredResultV2> => {
  const headers: Record<string, string> = {};
  response.headers.forEach((value, name) => {
    if (name !== 'set-cookie') {
      headers[name] = value;
    }
  });
  return {
    statusCode: response.status,
    headers,
    cookies: response.headers.getSetCookie(),
    body: await response.text(),
  };
};
