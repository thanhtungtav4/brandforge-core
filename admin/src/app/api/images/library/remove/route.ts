import {handleCore, str} from '@/lib/api';
import {removeLibraryImage} from '@/lib/core/tools';

/**
 * Remove one library image. The UI previews first (confirm=false
 * — the core answers what WOULD be removed and how the file
 * would be handled), then sends confirm=true from its dialog.
 * A core-managed file is moved to _removed/, never unlinked.
 */
export async function POST(request: Request) {
  return handleCore(request, body =>
    removeLibraryImage(
      str(body, 'brandId'),
      str(body, 'imageId'),
      body.confirm === true,
    ),
  );
}
