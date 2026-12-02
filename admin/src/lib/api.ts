import 'server-only';

/**
 * Shared plumbing for the /api route handlers: parse the JSON body,
 * run the core call, return its result verbatim (tool-level errors
 * travel in the core's {error} shape with a 200 — they are domain
 * results the UI renders). Only transport failures (core down /
 * session dead after the client's own retry) become a 502.
 */
export async function handleCore<T>(
  request: Request,
  fn: (body: Record<string, unknown>) => Promise<T>,
): Promise<Response> {
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return Response.json({error: 'Request body must be JSON'}, {status: 400});
  }
  try {
    return Response.json(await fn(body));
  } catch (err) {
    return Response.json(
      {
        error:
          `Không kết nối được brandforge-core: ` +
          `${err instanceof Error ? err.message : String(err)}`,
      },
      {status: 502},
    );
  }
}

export function str(body: Record<string, unknown>, key: string): string {
  const v = body[key];
  return typeof v === 'string' ? v : '';
}

export function num(body: Record<string, unknown>, key: string): number {
  const v = body[key];
  return typeof v === 'number' && Number.isFinite(v) ? v : 0;
}

export function strList(
  body: Record<string, unknown>,
  key: string,
): string[] {
  const v = body[key];
  return Array.isArray(v)
    ? v.filter((x): x is string => typeof x === 'string')
    : [];
}
