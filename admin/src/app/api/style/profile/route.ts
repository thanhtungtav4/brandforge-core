import {handleCore, str} from '@/lib/api';
import {getStyleProfileById} from '@/lib/core/tools';

/** One stored Style Profile by id (core-refreshed). */
export async function POST(request: Request) {
  return handleCore(request, body =>
    getStyleProfileById(str(body, 'profileId')),
  );
}
