import {handleCore} from '@/lib/api';
import {briefOf} from '@/lib/brief';
import {validateBrief} from '@/lib/core/tools';

/** Validate a brief against its own brand (prohibited-claim
 * detection included). Changes no state — the create form runs
 * this before it will call start_draft at all. */
export async function POST(request: Request) {
  return handleCore(request, body => validateBrief(briefOf(body)));
}
