import {handleCore, str} from '@/lib/api';
import {getCraftCards} from '@/lib/core/tools';

/** Trigger-retrieve Layer 4 technique cards for the library
 * browser: format + intent + keyword query, exactly the inputs
 * the writing flow retrieves with. */
export async function POST(request: Request) {
  return handleCore(request, body =>
    getCraftCards(
      str(body, 'format') || 'blog',
      str(body, 'intent'),
      str(body, 'query'),
    ),
  );
}
