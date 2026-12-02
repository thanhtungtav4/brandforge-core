import type {BriefInput} from '@/lib/core/tools';

/**
 * Parse a brief out of a request body (round 10). Only the
 * fields the core's brief schema consumes are carried over —
 * topic/format/brand/title/keyword/intent/persona/style profile
 * — so the UI can never smuggle an invented field into a stored
 * brief. Empty optionals are dropped, not sent as "".
 */
export function briefOf(body: Record<string, unknown>): BriefInput {
  const raw =
    typeof body.brief === 'object' && body.brief !== null
      ? (body.brief as Record<string, unknown>)
      : body;
  const s = (key: string): string =>
    typeof raw[key] === 'string' ? (raw[key] as string).trim() : '';
  const brief: BriefInput = {topic: s('topic'), format: s('format')};
  const optional = [
    'brand_id',
    'title',
    'keyword',
    'intent',
    'persona_id',
    'style_profile_id',
  ] as const;
  for (const key of optional) {
    const v = s(key);
    if (v) brief[key] = v;
  }
  return brief;
}
