import {handleCore, str} from '@/lib/api';
import {clearCorpusChoice} from '@/lib/core/tools';

export async function POST(request: Request) {
  return handleCore(request, body =>
    clearCorpusChoice(str(body, 'brandId')),
  );
}
