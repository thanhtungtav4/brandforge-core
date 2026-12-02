import {handleCore, str} from '@/lib/api';
import {deleteSeoProfile} from '@/lib/core/tools';

/**
 * Delete one draft's SEO profile. A profile in state `exported`
 * is refused by the core (historical record of a delivered
 * article) — the refusal surfaces verbatim in the workspace.
 */
export async function POST(request: Request) {
  return handleCore(request, body =>
    deleteSeoProfile(str(body, 'draftId'), body.confirm === true),
  );
}
