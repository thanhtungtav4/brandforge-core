import {handleCore, str} from '@/lib/api';
import {recordSeoShortfallException} from '@/lib/core/tools';

export async function POST(request: Request) {
  return handleCore(request, body =>
    recordSeoShortfallException(
      str(body, 'draftId'),
      str(body, 'reason'),
    ),
  );
}
