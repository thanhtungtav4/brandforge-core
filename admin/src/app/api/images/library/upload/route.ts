import {mkdir, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {addLibraryImage, isCoreError} from '@/lib/core/tools';
import {IMAGE_EXTENSIONS, coreDir} from '@/lib/images';

/**
 * Upload one image file into a brand's library (Codex review
 * 23 Nov — adding used to require typing a server path/URL).
 *
 * The bytes land in the core project's image inbox
 * (data/image_library_inbox/<brand>/), the same drop the Zalo
 * import flow uses, and the library entry is then registered with
 * add_library_image pointing at that absolute path — the core
 * still stores refs only and never copies bytes itself; this
 * route is app-side plumbing next to the core, exactly like the
 * /api/images/file serving route. Validation mirrors that route's
 * boundary: image extensions only, a size cap, a slug-shaped
 * brand id (it becomes a directory name), and a sanitised,
 * collision-proof filename.
 */

const MAX_BYTES = 15 * 1024 * 1024;
const BRAND_ID_SHAPE = /^[a-z0-9][a-z0-9-_]*$/i;

function badRequest(error: string): Response {
  return Response.json({error}, {status: 400});
}

export async function POST(request: Request) {
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return badRequest('Body phải là multipart/form-data');
  }
  const brandId = String(form.get('brandId') ?? '');
  const description = String(form.get('description') ?? '').trim();
  const source = String(form.get('source') ?? 'client') || 'client';
  const tags = String(form.get('tags') ?? '')
    .split(',')
    .map(s => s.trim())
    .filter(Boolean);
  const file = form.get('file');

  if (!BRAND_ID_SHAPE.test(brandId)) {
    return badRequest(`brand_id không hợp lệ: ${brandId}`);
  }
  if (!description) {
    return badRequest('Cần mô tả ảnh (thư viện xếp hạng theo mô tả)');
  }
  if (!(file instanceof File) || file.size === 0) {
    return badRequest('Chưa chọn file ảnh');
  }
  if (file.size > MAX_BYTES) {
    return badRequest(
      `Ảnh quá lớn (${(file.size / 1024 / 1024).toFixed(1)} MB) — tối đa 15 MB`,
    );
  }
  const ext = path.extname(file.name).toLowerCase();
  if (!IMAGE_EXTENSIONS.has(ext)) {
    return badRequest(
      `Định dạng ${ext || '(không rõ)'} không được hỗ trợ — chỉ nhận ${[...IMAGE_EXTENSIONS].join(', ')}`,
    );
  }
  const base =
    path
      .basename(file.name, ext)
      .replace(/[^a-zA-Z0-9-_]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 60) || 'anh';
  const dir = path.join(coreDir(), 'data', 'image_library_inbox', brandId);
  const filename = `${base}-${Date.now()}${ext}`;
  const target = path.join(dir, filename);
  try {
    await mkdir(dir, {recursive: true});
    await writeFile(target, new Uint8Array(await file.arrayBuffer()));
  } catch (err) {
    return Response.json(
      {
        error: `Không ghi được file vào hộp thư ảnh của core: ${err instanceof Error ? err.message : String(err)}`,
      },
      {status: 500},
    );
  }
  try {
    const result = await addLibraryImage({
      brandId,
      ref: target,
      description,
      tags,
      source,
    });
    if (isCoreError(result)) {
      return Response.json(result);
    }
    return Response.json({...result, uploaded_ref: target});
  } catch (err) {
    return Response.json(
      {
        error:
          `Không kết nối được brandforge-core: ` +
          `${err instanceof Error ? err.message : String(err)}`,
      },
      {status: 502},
    );
  }
}
