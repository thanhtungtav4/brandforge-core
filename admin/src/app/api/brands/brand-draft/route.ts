import {handleCore, str} from '@/lib/api';
import {updateBrandDraft} from '@/lib/core/tools';

/** Save field edits to a brand draft via the core's
 * update_brand_draft (round 9): the editor sends ONLY the fields
 * the user changed as the patch; the core merges them into the
 * stored draft (everything unnamed is preserved) and validates
 * before writing. Its structured errors travel verbatim. */
export async function POST(request: Request) {
  return handleCore(request, body => {
    const patch = body.patch;
    if (
      typeof patch !== 'object' ||
      patch === null ||
      Array.isArray(patch)
    ) {
      return Promise.resolve({error: 'patch phải là một object'});
    }
    return updateBrandDraft(
      str(body, 'brandId'),
      patch as Record<string, unknown>,
    );
  });
}
