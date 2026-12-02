import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {IMAGE_CONTENT_TYPES, localImagePath} from '@/lib/images';

/**
 * Serve one library/draft image file from disk. Refs are core data
 * (absolute paths on this machine); the route only serves image
 * files that live under the core project directory — the same
 * containment `localImagePath` applies when pages build thumbnail
 * srcs — so a crafted ref can never read arbitrary files.
 */
export async function GET(request: Request) {
  const ref = new URL(request.url).searchParams.get('ref') ?? '';
  const file = localImagePath(ref);
  if (!file) {
    return Response.json({error: 'Ref không hợp lệ'}, {status: 400});
  }
  try {
    const bytes = await readFile(/*turbopackIgnore: true*/ file);
    return new Response(new Uint8Array(bytes), {
      headers: {
        'Content-Type':
          IMAGE_CONTENT_TYPES[path.extname(file).toLowerCase()] ??
          'application/octet-stream',
        'Cache-Control': 'private, max-age=3600',
      },
    });
  } catch {
    return Response.json({error: 'Không đọc được file ảnh'}, {status: 404});
  }
}
