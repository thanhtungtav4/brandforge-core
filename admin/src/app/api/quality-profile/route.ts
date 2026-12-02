import {handleCore, str} from '@/lib/api';
import {getQualityProfile} from '@/lib/core/tools';

/** Resolve a Quality Profile by format name (→ the core's preset)
 * or by a saved custom profile id. The core's structured error
 * (unknown id) travels verbatim, including its formats list. */
export async function POST(request: Request) {
  return handleCore(request, body =>
    getQualityProfile(str(body, 'formatOrId')),
  );
}
