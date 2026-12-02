import {handleCore, str, strList} from '@/lib/api';
import {saveSeoDirection} from '@/lib/core/tools';

export async function POST(request: Request) {
  return handleCore(request, body =>
    saveSeoDirection({
      draftId: str(body, 'draftId'),
      primaryIntent: str(body, 'primaryIntent'),
      secondaryIntents: strList(body, 'secondaryIntents'),
      rationaleClaimIds: strList(body, 'rationaleClaimIds'),
    }),
  );
}
