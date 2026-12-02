import {handleCore, str} from '@/lib/api';
import {styleMatchText} from '@/lib/core/tools';

/** Advisory style_match of a pasted paragraph against a profile. */
export async function POST(request: Request) {
  return handleCore(request, body =>
    styleMatchText(str(body, 'text'), str(body, 'profileId')),
  );
}
