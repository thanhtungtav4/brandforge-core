import {handleCore} from '@/lib/api';
import {listQualityProfiles} from '@/lib/core/tools';

/** The saved CUSTOM Quality Profiles — the quality panel's
 * pick-list (round 9), replacing the free-text id lookup. */
export async function POST(request: Request) {
  return handleCore(request, () => listQualityProfiles());
}
