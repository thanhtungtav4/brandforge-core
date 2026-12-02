import {handleCore, num, str} from '@/lib/api';
import {importWordpressPost} from '@/lib/core/tools';

/**
 * Import ONE WordPress post into a core draft. READ-ONLY against
 * WordPress (the core GETs the post and snapshots it locally).
 * A duplicate import is refused by the core with a message naming
 * the existing draft — the picker surfaces that message verbatim.
 */
export async function POST(request: Request) {
  return handleCore(request, body =>
    importWordpressPost(str(body, 'brandId'), num(body, 'wpPostId')),
  );
}
