import {handleCore, str} from '@/lib/api';
import {checkGeo} from '@/lib/core/tools';

export async function POST(request: Request) {
  return handleCore(request, body => checkGeo(str(body, 'draftId')));
}
