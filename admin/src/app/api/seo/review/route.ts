import {handleCore, str} from '@/lib/api';
import {recordSeoReview, type SeoReviewItem} from '@/lib/core/tools';

export async function POST(request: Request) {
  return handleCore(request, body => {
    const verdict = str(body, 'verdict');
    if (verdict !== 'approved' && verdict !== 'changes_requested') {
      return Promise.resolve({error: `verdict không hợp lệ: ${verdict}`});
    }
    const items = Array.isArray(body.items)
      ? (body.items as SeoReviewItem[])
      : [];
    const expert =
      body.expertReview && typeof body.expertReview === 'object'
        ? (body.expertReview as {
            required: boolean;
            status?: string;
            reviewer?: string;
          })
        : null;
    return recordSeoReview({
      draftId: str(body, 'draftId'),
      items,
      verdict,
      expertReview: expert,
      expectedContentSha: str(body, 'expectedContentSha') || undefined,
      expectedOutlineVersion: typeof body.expectedOutlineVersion === 'number'
        ? body.expectedOutlineVersion
        : undefined,
    });
  });
}
