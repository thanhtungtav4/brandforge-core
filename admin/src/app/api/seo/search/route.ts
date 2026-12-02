import {handleCore, str} from '@/lib/api';
import {searchGoogleForDraft} from '@/lib/core/tools';

export async function POST(request: Request) {
  return handleCore(request, body => searchGoogleForDraft({
    draftId: str(body, 'draftId'),
    country: str(body, 'country'),
    language: str(body, 'language'),
    location: str(body, 'location'),
    device: str(body, 'device'),
  }));
}
