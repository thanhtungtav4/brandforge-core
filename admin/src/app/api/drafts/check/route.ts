import {handleCore, str} from '@/lib/api';
import {checkDraftAll} from '@/lib/core/tools';

export async function POST(request: Request) {
  return handleCore(request, body =>
    checkDraftAll(str(body, 'draftId'), str(body, 'qualityProfile')),
  );
}
