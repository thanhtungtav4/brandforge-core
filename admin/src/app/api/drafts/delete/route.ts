import {handleCore, str} from '@/lib/api';
import {deleteDraft} from '@/lib/core/tools';

/**
 * Delete one stored draft. `confirm` must be literally true in
 * the body for the core to delete an APPROVED draft — the UI
 * only sends it after its explicit confirmation dialog.
 */
export async function POST(request: Request) {
  return handleCore(request, body =>
    deleteDraft(str(body, 'draftId'), body.confirm === true),
  );
}
