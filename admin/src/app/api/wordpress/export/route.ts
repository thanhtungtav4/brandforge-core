import {handleCore, str} from '@/lib/api';
import {exportDraftToWordpress} from '@/lib/core/tools';

export async function POST(request: Request) {
  return handleCore(request, body =>
    exportDraftToWordpress(
      str(body, 'brandId'),
      str(body, 'draftId'),
      body.force === true,
    ),
  );
}
