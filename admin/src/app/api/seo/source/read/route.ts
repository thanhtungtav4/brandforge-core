import {handleCore, str} from '@/lib/api';
import {recordSeoSourceRead} from '@/lib/core/tools';

const READ_STATUSES = ['read', 'partial', 'failed', 'excluded'] as const;

export async function POST(request: Request) {
  return handleCore(request, body => {
    const readStatus = str(body, 'readStatus');
    if (
      !READ_STATUSES.includes(
        readStatus as (typeof READ_STATUSES)[number],
      )
    ) {
      return Promise.resolve({
        error: `readStatus không hợp lệ: ${readStatus}`,
      });
    }
    const pageType = str(body, 'pageType');
    return recordSeoSourceRead({
      draftId: str(body, 'draftId'),
      sourceId: str(body, 'sourceId'),
      readStatus: readStatus as (typeof READ_STATUSES)[number],
      reason: str(body, 'reason'),
      contentTruncated: body.contentTruncated === true,
      pageType: pageType || null,
    });
  });
}
