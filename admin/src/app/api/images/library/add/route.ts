import {handleCore, str, strList} from '@/lib/api';
import {addLibraryImage} from '@/lib/core/tools';

/**
 * Add one image to a brand's library. The core stores the ref and
 * metadata only (never image bytes) and validates the entry; its
 * errors surface verbatim.
 */
export async function POST(request: Request) {
  return handleCore(request, body => {
    const width = typeof body.width === 'number' ? body.width : 0;
    const height = typeof body.height === 'number' ? body.height : 0;
    return addLibraryImage({
      brandId: str(body, 'brandId'),
      ref: str(body, 'ref'),
      description: str(body, 'description'),
      tags: strList(body, 'tags'),
      source: str(body, 'source') || 'client',
      dimensions:
        width > 0 && height > 0 ? {width, height} : undefined,
    });
  });
}
