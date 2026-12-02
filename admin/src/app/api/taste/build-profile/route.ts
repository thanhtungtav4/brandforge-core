import {handleCore, str} from '@/lib/api';
import {buildTasteProfile} from '@/lib/core/tools';

export async function POST(request: Request) {
  return handleCore(request, body =>
    buildTasteProfile(str(body, 'brandId')),
  );
}
