import {handleCore, str} from '@/lib/api';
import {unregisterCorpus} from '@/lib/core/tools';

/**
 * Unregister one corpus. The core refuses while any brand's
 * corpus choice points at it (brands named in the refusal);
 * the linked style profile is NOT deleted.
 */
export async function POST(request: Request) {
  return handleCore(request, body =>
    unregisterCorpus(str(body, 'corpusId'), body.confirm === true),
  );
}
