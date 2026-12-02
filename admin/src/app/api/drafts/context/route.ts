import {handleCore} from '@/lib/api';
import {briefOf} from '@/lib/brief';
import {assembleContext} from '@/lib/core/tools';

/** Assemble the writing context for a brief — a read-only view
 * of exactly what the writing model is given. Nothing is
 * stored; the context is rebuilt from the live stores per call. */
export async function POST(request: Request) {
  return handleCore(request, body => assembleContext(briefOf(body)));
}
