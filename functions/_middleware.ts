import { applySecurityHeaders } from "./lib/security";

type MiddlewareContext = {
  request: Request;
  next: () => Promise<Response>;
};

export const onRequest = async (context: MiddlewareContext): Promise<Response> => {
  const response = await context.next();
  const headers = new Headers(response.headers);
  applySecurityHeaders(headers, context.request);
  const empty = response.status === 204 || response.status === 304;
  return new Response(empty ? null : response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
};
