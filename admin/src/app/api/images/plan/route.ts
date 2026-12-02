import {handleCore, str} from '@/lib/api';
import {planImages} from '@/lib/core/tools';

/**
 * Plan (or re-plan) a draft's image slots. Re-planning keeps
 * fulfilments whose slot ids still exist — the core owns that
 * rule; this route only forwards.
 */
export async function POST(request: Request) {
  return handleCore(request, body =>
    planImages(str(body, 'draftId')),
  );
}
