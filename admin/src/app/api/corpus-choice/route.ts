import {handleCore, str} from '@/lib/api';
import {setCorpusChoice} from '@/lib/core/tools';

export async function POST(request: Request) {
  return handleCore(request, body =>
    setCorpusChoice(str(body, 'brandId'), str(body, 'corpusId')),
  );
}
