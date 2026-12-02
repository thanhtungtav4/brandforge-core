import {handleCore, str} from '@/lib/api';
import {setImage} from '@/lib/core/tools';

/** Assign/replace one planned slot's image by ref/URL. Only
 * 'ai' and 'client' are accepted here — 'searched' fulfilment
 * needs a vetted candidate from the image-chain v2 pool, which
 * this form deliberately does not offer. */
export async function POST(request: Request) {
  return handleCore(request, body => {
    const source = str(body, 'source');
    if (source !== 'ai' && source !== 'client') {
      return Promise.resolve({
        error: `source phải là 'ai' hoặc 'client', nhận: ${source}`,
      });
    }
    return setImage({
      draftId: str(body, 'draftId'),
      imageId: str(body, 'imageId'),
      source,
      ref: str(body, 'ref'),
      alt: str(body, 'alt'),
      caption: str(body, 'caption'),
      description: str(body, 'description'),
      filename: str(body, 'filename'),
      promptUsed: str(body, 'promptUsed'),
    });
  });
}
