#!/usr/bin/env node
/**
 * One-command dev flow: `npm run dev` brings up the brandforge core
 * (MCP over streamable HTTP) and this app together.
 *
 * Robustness rule: if a core already answers on BRANDFORGE_CORE_URL
 * it is REUSED — never spawned twice, never killed by this script.
 * Only a core this script spawned itself is stopped on exit.
 */
import {spawn} from 'node:child_process';
import {existsSync} from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const appDir = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const coreUrl = process.env.BRANDFORGE_CORE_URL ?? 'http://127.0.0.1:8765/mcp';
const coreDir =
  process.env.BRANDFORGE_CORE_DIR ?? path.resolve(appDir, '..');
const corePython =
  process.env.BRANDFORGE_CORE_PYTHON ??
  path.join(coreDir, '.venv', 'bin', 'python');

const children = [];
let spawnedCore = null;

async function coreAnswers() {
  try {
    const res = await fetch(coreUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'initialize',
        params: {
          protocolVersion: '2025-03-26',
          capabilities: {},
          clientInfo: {name: 'brandforge-dev-probe', version: '0'},
        },
      }),
      signal: AbortSignal.timeout(3000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

function run(command, args, options = {}) {
  const child = spawn(command, args, {stdio: 'inherit', ...options});
  children.push(child);
  return child;
}

function shutdown(code = 0) {
  for (const child of children) {
    if (!child.killed) child.kill('SIGTERM');
  }
  process.exit(code);
}

process.on('SIGINT', () => shutdown(0));
process.on('SIGTERM', () => shutdown(0));

async function main() {
  if (await coreAnswers()) {
    console.log(`[brandforge] Core đã chạy sẵn ở ${coreUrl} — dùng lại, không khởi động thêm.`);
  } else {
    if (!existsSync(corePython)) {
      console.error(
        `[brandforge] Không thấy Python của core tại ${corePython}.\n` +
          'Đặt BRANDFORGE_CORE_DIR / BRANDFORGE_CORE_PYTHON, hoặc khởi động core thủ công:\n' +
          `  cd ${coreDir} && .venv/bin/python mcp_server.py --transport http`,
      );
      process.exit(1);
    }
    const url = new URL(coreUrl);
    console.log(`[brandforge] Đang khởi động core tại ${coreDir} …`);
    spawnedCore = run(corePython, ['mcp_server.py', '--transport', 'http'], {
      cwd: coreDir,
      env: {
        ...process.env,
        CONTENT_CORE_HTTP_HOST: url.hostname,
        CONTENT_CORE_HTTP_PORT: url.port || '8765',
      },
    });
    const deadline = Date.now() + 30_000;
    while (!(await coreAnswers())) {
      if (Date.now() > deadline) {
        console.error('[brandforge] Core không trả lời sau 30 giây — thoát.');
        shutdown(1);
      }
      await new Promise(r => setTimeout(r, 500));
    }
    console.log('[brandforge] Core đã sẵn sàng.');
  }

  const nextBin = path.join(appDir, 'node_modules', '.bin', 'next');
  const app = run(nextBin, ['dev'], {cwd: appDir});
  app.on('exit', code => shutdown(code ?? 0));
  if (spawnedCore) {
    spawnedCore.on('exit', code => {
      console.error(`[brandforge] Core thoát (mã ${code}) — dừng app.`);
      shutdown(code ?? 1);
    });
  }
}

main();
