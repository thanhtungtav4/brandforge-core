import {handleCore, str} from '@/lib/api';
import {
  brandCheckDraft,
  craftCheckDraft,
  factCheckDraft,
  qualityScoreDraft,
  seoCheckDraft,
} from '@/lib/core/tools';

const CHECKERS = ['fact', 'brand', 'craft', 'seo', 'quality'] as const;

/** Run ONE checker layer against a stored draft (round 10) —
 * the per-layer counterpart to check_draft_all. Each result
 * mirrors the individual core tool's own shape; nothing is
 * recorded (final_gate remains the only verdict). */
export async function POST(request: Request) {
  return handleCore<unknown>(request, body => {
    const draftId = str(body, 'draftId');
    const checker = str(body, 'checker');
    switch (checker) {
      case 'fact':
        return factCheckDraft(draftId);
      case 'brand':
        return brandCheckDraft(draftId);
      case 'craft':
        return craftCheckDraft(draftId);
      case 'seo':
        return seoCheckDraft(draftId);
      case 'quality':
        return qualityScoreDraft(draftId);
      default:
        return Promise.resolve({
          error: `checker phải là một trong: ${CHECKERS.join(', ')}`,
        });
    }
  });
}
