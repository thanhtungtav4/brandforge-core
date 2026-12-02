import {handleCore, str} from '@/lib/api';
import {setRewriteVerdict} from '@/lib/core/tools';

const VERDICTS = ['rewrite', 'audit_only', 'drop'] as const;

/** Record the OWNER's verdict on an imported draft — one
 * verdict per post, the owner's call (the research pack's
 * per-item discipline). The core refuses non-imported drafts. */
export async function POST(request: Request) {
  return handleCore(request, body => {
    const verdict = str(body, 'verdict');
    if (!VERDICTS.includes(verdict as (typeof VERDICTS)[number])) {
      return Promise.resolve({
        error: `verdict phải là một trong: ${VERDICTS.join(', ')}`,
      });
    }
    return setRewriteVerdict(
      str(body, 'draftId'),
      verdict as (typeof VERDICTS)[number],
      str(body, 'reason'),
    );
  });
}
