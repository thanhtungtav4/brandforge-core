import 'server-only';

import {execFile} from 'node:child_process';
import {existsSync} from 'node:fs';
import path from 'node:path';
import {promisify} from 'node:util';

const execFileAsync = promisify(execFile);

/**
 * Fetch a site's pages for a pack's OWN source, using the core's
 * own fetch_site.py CLI — the same tool the host-app flow uses.
 * The MCP server itself stays offline by design; page fetching
 * has always lived in this CLI helper, and the app shells out to
 * it exactly like scripts/dev.mjs shells out to the core server.
 * Core resolution mirrors dev.mjs: BRANDFORGE_CORE_DIR /
 * BRANDFORGE_CORE_PYTHON, defaulting to the repository root.
 */
function corePaths(): {coreDir: string; corePython: string} {
  const appDir = process.cwd();
  const coreDir =
    process.env.BRANDFORGE_CORE_DIR ??
    path.resolve(appDir, '..');
  const corePython =
    process.env.BRANDFORGE_CORE_PYTHON ??
    path.join(coreDir, '.venv', 'bin', 'python');
  return {coreDir, corePython};
}

export interface FetchedSite {
  root: string;
  pages: Array<Record<string, unknown>>;
}

export async function fetchSitePages(rootUrl: string): Promise<FetchedSite> {
  let parsed: URL;
  try {
    parsed = new URL(rootUrl);
  } catch {
    throw new Error(`URL không hợp lệ: ${rootUrl}`);
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Chỉ tải được các địa chỉ http/https.');
  }
  const {coreDir, corePython} = corePaths();
  if (!existsSync(/*turbopackIgnore: true*/ corePython)) {
    throw new Error(
      `Không thấy Python của core tại ${corePython} — đặt BRANDFORGE_CORE_DIR / BRANDFORGE_CORE_PYTHON.`,
    );
  }
  const {stdout} = await execFileAsync(
    corePython,
    ['fetch_site.py', rootUrl, '--max-pages', '8'],
    {
      cwd: coreDir,
      timeout: 180_000,
      maxBuffer: 64 * 1024 * 1024,
    },
  );
  const data = JSON.parse(stdout) as {
    root?: string;
    pages?: Array<Record<string, unknown>>;
  };
  return {root: data.root ?? rootUrl, pages: data.pages ?? []};
}
