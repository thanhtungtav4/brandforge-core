import {handleCore, str} from '@/lib/api';
import {reopenSeoAnalysis} from '@/lib/core/tools';

export async function POST(request: Request) {
  return handleCore(request, body =>
    reopenSeoAnalysis(str(body, 'draftId'), str(body, 'reason')),
  );
}
