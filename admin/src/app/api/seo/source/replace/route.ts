import {handleCore, num, str} from '@/lib/api';
import {addSeoReplacementSource} from '@/lib/core/tools';

export async function POST(request: Request) {
  return handleCore(request, body =>
    addSeoReplacementSource({
      draftId: str(body, 'draftId'),
      replacesSourceId: str(body, 'replacesSourceId'),
      url: str(body, 'url'),
      observedRank: num(body, 'observedRank'),
      reason: str(body, 'reason'),
      title: str(body, 'title'),
    }),
  );
}
