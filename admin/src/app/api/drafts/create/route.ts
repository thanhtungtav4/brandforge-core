import {handleCore} from '@/lib/api';
import {briefOf} from '@/lib/brief';
import {startDraft} from '@/lib/core/tools';

/** Start a new draft for a brief. The core stores whatever
 * brief it is given — validation is the caller's discipline
 * (the create form validates first and refuses invalid briefs),
 * exactly as in the host writing flow. */
export async function POST(request: Request) {
  return handleCore(request, body => startDraft(briefOf(body)));
}
