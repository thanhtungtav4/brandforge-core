import {handleCore, str, strList} from '@/lib/api';
import {saveStyleProfile} from '@/lib/core/tools';

/** Build + persist a Style Profile from pasted samples for this
 * brand. No excerpts toggle exists in the UI; the core default
 * (store_excerpts=false) applies. */
export async function POST(request: Request) {
  return handleCore(request, body =>
    saveStyleProfile(
      str(body, 'name'),
      strList(body, 'samples'),
      str(body, 'brandId'),
    ),
  );
}
