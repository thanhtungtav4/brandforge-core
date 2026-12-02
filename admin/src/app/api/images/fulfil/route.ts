import {handleCore, str} from '@/lib/api';
import {fulfilImagesFromLibrary} from '@/lib/core/tools';

/**
 * Library-first fulfilment of a draft's unfilled slots. Slots the
 * library cannot cover come back as needs_generation for the
 * writer/host — the admin reports them, it does not invent images.
 */
export async function POST(request: Request) {
  return handleCore(request, body =>
    fulfilImagesFromLibrary(str(body, 'draftId')),
  );
}
