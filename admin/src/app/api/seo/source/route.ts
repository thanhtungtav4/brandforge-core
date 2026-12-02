import {handleCore, num, str} from '@/lib/api';
import {addSeoSource} from '@/lib/core/tools';

export async function POST(request: Request) {
  return handleCore(request, body =>
    addSeoSource({
      draftId: str(body, 'draftId'),
      url: str(body, 'url'),
      observedRank: num(body, 'observedRank'),
      title: str(body, 'title'),
    }),
  );
}
