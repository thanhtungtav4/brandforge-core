import {handleCore, str} from '@/lib/api';
import {createResearchPack} from '@/lib/core/tools';

export async function POST(request: Request) {
  return handleCore(request, body =>
    createResearchPack(str(body, 'brandId')),
  );
}
