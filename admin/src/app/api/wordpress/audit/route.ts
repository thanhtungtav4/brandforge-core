import {handleCore, str} from '@/lib/api';
import {auditImportedPost} from '@/lib/core/tools';

/** Re-run the original-post audit on an imported draft (the
 * audit is advisory context for the owner's verdict — it
 * overwrites original_audit only, never gate_history). */
export async function POST(request: Request) {
  return handleCore(request, body =>
    auditImportedPost(str(body, 'draftId')),
  );
}
