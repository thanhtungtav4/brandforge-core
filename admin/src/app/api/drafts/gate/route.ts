import {handleCore, str} from '@/lib/api';
import {finalGate} from '@/lib/core/tools';

export async function POST(request: Request) {
  return handleCore(request, body =>
    finalGate(str(body, 'draftId'), str(body, 'qualityProfile')),
  );
}
