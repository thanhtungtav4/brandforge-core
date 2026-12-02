import {handleCore, str, strList} from '@/lib/api';
import {scoreSectionVariants} from '@/lib/core/tools';

const ROLES = ['headline', 'opening', 'cta', 'closing'];

/** Best-of-N scoring for one section role of a stored draft.
 * The 2–5 count and non-empty rules are the core's; its errors
 * travel verbatim. */
export async function POST(request: Request) {
  return handleCore(request, body => {
    const role = str(body, 'sectionRole');
    if (!ROLES.includes(role)) {
      return Promise.resolve({
        error: `sectionRole phải là một trong: ${ROLES.join(', ')}`,
      });
    }
    return scoreSectionVariants({
      draftId: str(body, 'draftId'),
      sectionRole: role,
      variants: strList(body, 'variants'),
    });
  });
}
