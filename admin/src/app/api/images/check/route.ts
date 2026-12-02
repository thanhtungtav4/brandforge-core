import {handleCore, str} from '@/lib/api';
import {imageCheck} from '@/lib/core/tools';

/** Run the deterministic image checker on demand. complete=true
 * counts unfulfilled slots as missing and ungraded images as
 * flagged — the same complete variant behind the manifest. */
export async function POST(request: Request) {
  return handleCore(request, body =>
    imageCheck(str(body, 'draftId'), body.complete === true),
  );
}
