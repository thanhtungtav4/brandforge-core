import {handleCore, str} from '@/lib/api';
import {deleteStyleProfile} from '@/lib/core/tools';

/**
 * Delete one style profile. The core refuses while the corpus
 * registry or a brand's taste profile references it — the
 * refusal names the reference and surfaces verbatim.
 */
export async function POST(request: Request) {
  return handleCore(request, body =>
    deleteStyleProfile(str(body, 'profileId'), body.confirm === true),
  );
}
