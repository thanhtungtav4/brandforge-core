import {handleCore, str} from '@/lib/api';
import {createSeoProfile} from '@/lib/core/tools';

export async function POST(request: Request) {
  return handleCore(request, body => {
    const ctx =
      body.searchContext && typeof body.searchContext === 'object'
        ? (body.searchContext as Record<string, unknown>)
        : {};
    return createSeoProfile(str(body, 'draftId'), str(body, 'keyword'), {
      market: str(ctx, 'market'),
      language: str(ctx, 'language'),
      location: str(ctx, 'location'),
      device: str(ctx, 'device'),
      searched_at: str(ctx, 'searched_at'),
    });
  });
}
