import 'server-only';

import {existsSync} from 'node:fs';
import path from 'node:path';

/**
 * Display plumbing for image refs. The core stores REFS only (a URL
 * or an absolute path on this machine — app and core run side by
 * side in this local tool). A URL ref displays directly; a local
 * file displays through /api/images/file, which re-validates the
 * same constraints applied here. Anything else (missing file,
 * relative path, non-image) resolves to null and the UI shows the
 * Thumbnail placeholder — a broken ref is a display state, never
 * a crash.
 */

export const IMAGE_EXTENSIONS = new Set([
  '.webp',
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.avif',
]);

export const IMAGE_CONTENT_TYPES: Record<string, string> = {
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.avif': 'image/avif',
};

/** The core project directory, resolved exactly like scripts/dev.mjs
 * resolves it (env override, else the sibling of the app folder). */
export function coreDir(): string {
  return (
    process.env.BRANDFORGE_CORE_DIR ??
    path.resolve(process.cwd(), '..')
  );
}

/** Resolve a stored ref to a servable local file path, or null when
 * the ref is not a local image file under the core directory. The
 * core-dir containment is the safety boundary: refs are data, and
 * data must never turn this route into a general file server. */
export function localImagePath(ref: string): string | null {
  if (!path.isAbsolute(ref)) return null;
  const resolved = path.resolve(ref);
  const root = coreDir();
  if (resolved !== root && !resolved.startsWith(root + path.sep)) {
    return null;
  }
  if (!IMAGE_EXTENSIONS.has(path.extname(resolved).toLowerCase())) {
    return null;
  }
  return resolved;
}

/** The src a Thumbnail/img should use for a stored ref, or null
 * when nothing displayable exists (caller renders a placeholder). */
export function displaySrcForRef(ref: string): string | null {
  if (/^https?:\/\//i.test(ref)) return ref;
  const local = localImagePath(ref);
  if (local && existsSync(/*turbopackIgnore: true*/ local)) {
    return `/api/images/file?ref=${encodeURIComponent(ref)}`;
  }
  return null;
}

/** True when the ref points at a local file that is gone — the UI
 * says so explicitly instead of showing a silent placeholder. */
export function isMissingLocalFile(ref: string): boolean {
  if (/^https?:\/\//i.test(ref)) return false;
  const local = localImagePath(ref);
  return local !== null && !existsSync(/*turbopackIgnore: true*/ local);
}
