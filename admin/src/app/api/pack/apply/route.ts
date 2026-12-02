import {handleCore, str} from '@/lib/api';
import {applyPack} from '@/lib/core/tools';

export async function POST(request: Request) {
  return handleCore(request, body => applyPack(str(body, 'brandId')));
}
