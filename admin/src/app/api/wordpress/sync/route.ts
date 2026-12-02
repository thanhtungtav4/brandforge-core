import {handleCore, str} from '@/lib/api';
import {syncWordpressEdits} from '@/lib/core/tools';

/**
 * Sync the owner's WordPress edits into the taste layer. The core
 * only GETs from WordPress — this route can never write to a site.
 */
export async function POST(request: Request) {
  return handleCore(request, body =>
    syncWordpressEdits({
      brandId: str(body, 'brandId'),
      draftId: str(body, 'draftId'),
    }),
  );
}
