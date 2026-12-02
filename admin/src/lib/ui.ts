/** Client-side POST helper for the /api mutation routes. Returns
 * the parsed JSON body; throws only on a non-JSON response. */
export async function postJson<T = Record<string, unknown>>(
  path: string,
  body: Record<string, unknown>,
): Promise<T> {
  const res = await fetch(path, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify(body),
  });
  return (await res.json()) as T;
}

export function errorOf(result: unknown): string | null {
  if (
    typeof result === 'object' &&
    result !== null &&
    typeof (result as {error?: unknown}).error === 'string'
  ) {
    return (result as {error: string}).error;
  }
  return null;
}
