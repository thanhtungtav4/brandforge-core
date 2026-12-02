import {handleCore, str} from '@/lib/api';
import {buildPackProposals} from '@/lib/core/tools';

export async function POST(request: Request) {
  return handleCore(request, body =>
    buildPackProposals(str(body, 'brandId')),
  );
}
