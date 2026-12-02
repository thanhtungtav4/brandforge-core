import {handleCore, strList} from '@/lib/api';
import {analyzeStyle} from '@/lib/core/tools';

/** Measure pasted samples (fingerprint + consistency) without
 * persisting anything. */
export async function POST(request: Request) {
  return handleCore(request, body =>
    analyzeStyle(strList(body, 'samples')),
  );
}
