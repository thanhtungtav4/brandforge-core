import {handleCore, num, str} from '@/lib/api';
import {approveSeoOutline} from '@/lib/core/tools';

export async function POST(request: Request) {
  return handleCore(request, body =>
    approveSeoOutline(str(body, 'draftId'), num(body, 'version')),
  );
}
