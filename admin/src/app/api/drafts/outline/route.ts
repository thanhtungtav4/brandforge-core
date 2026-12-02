import {handleCore, str} from '@/lib/api';
import {briefOf} from '@/lib/brief';
import {makeOutline} from '@/lib/core/tools';

/** Generate the deterministic template outline for the draft's
 * brief and store it into the draft (make_outline with
 * draft_id). Regenerating replaces the stored outline — the
 * sections themselves are untouched. */
export async function POST(request: Request) {
  return handleCore(request, body =>
    makeOutline(briefOf(body), str(body, 'draftId')),
  );
}
