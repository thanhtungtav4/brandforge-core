import 'server-only';

import {Client} from '@modelcontextprotocol/sdk/client/index.js';
import {StreamableHTTPClientTransport} from '@modelcontextprotocol/sdk/client/streamableHttp.js';

/**
 * Typed client for the brandforge-core MCP server (streamable HTTP).
 *
 * The core is the referee/engine; this app is only a shell. All core
 * access goes through this module, server-side only (`server-only`):
 * the browser never speaks MCP — pages read through server
 * components and mutate through the /api route handlers, both of
 * which call `callTool` here.
 *
 * Session protocol: the official SDK's StreamableHTTPClientTransport
 * performs the initialize handshake and carries the Mcp-Session-Id
 * header on every subsequent request, per the MCP streamable-HTTP
 * spec. One client is kept per Node process (globalThis singleton);
 * if a call fails at the transport level (core restarted, session
 * expired), the connection is rebuilt once and the call retried.
 */

export function coreUrl(): string {
  return process.env.BRANDFORGE_CORE_URL ?? 'http://127.0.0.1:8765/mcp';
}

type GlobalWithCore = typeof globalThis & {
  __brandforgeCoreClient?: Promise<Client>;
};

async function connect(): Promise<Client> {
  const transport = new StreamableHTTPClientTransport(new URL(coreUrl()));
  const client = new Client({name: 'brandforge-app', version: '0.1.0'});
  await client.connect(transport);
  return client;
}

function getClient(): Promise<Client> {
  const g = globalThis as GlobalWithCore;
  if (!g.__brandforgeCoreClient) {
    g.__brandforgeCoreClient = connect();
  }
  return g.__brandforgeCoreClient;
}

async function resetClient(): Promise<Client> {
  const g = globalThis as GlobalWithCore;
  try {
    const old = await g.__brandforgeCoreClient;
    await old?.close();
  } catch {
    // A dead connection is the reason we are resetting; ignore.
  }
  g.__brandforgeCoreClient = connect();
  return g.__brandforgeCoreClient;
}

/** Unwrap an MCP tool result the way the core's Python clients do:
 * structuredContent.result when present, else the JSON text block. */
function unwrap(result: unknown): unknown {
  const r = result as {
    structuredContent?: Record<string, unknown>;
    content?: Array<{type: string; text?: string}>;
    isError?: boolean;
  };
  if (r?.structuredContent && typeof r.structuredContent === 'object') {
    const sc = r.structuredContent;
    return 'result' in sc ? sc.result : sc;
  }
  for (const item of r?.content ?? []) {
    if (item.type === 'text' && item.text) {
      try {
        return JSON.parse(item.text);
      } catch {
        return {error: item.text};
      }
    }
  }
  return {error: 'Empty result from core'};
}

/**
 * Call one core tool. Tool-level failures come back in the core's
 * uniform {"error": ...} dialect and are RETURNED, not thrown —
 * callers render them. Transport failures throw after one reconnect
 * retry; route handlers translate those into a 502.
 *
 * `retry: false` opts OUT of the reconnect retry for calls that are
 * not safe to repeat blindly: a transport failure can mean the
 * request already landed and only the RESPONSE was lost. The
 * WordPress export is the case in point (fix round F2) — the core
 * reconciles a lost export itself (attempt + slug adoption), and
 * the retry that matters is the user's next click, which reaches
 * that reconciliation instead of re-firing the create.
 */
export async function callTool<T = Record<string, unknown>>(
  name: string,
  args: Record<string, unknown> = {},
  options: {retry?: boolean} = {},
): Promise<T> {
  try {
    const client = await getClient();
    return unwrap(await client.callTool({name, arguments: args})) as T;
  } catch (err) {
    if (options.retry === false) throw err;
    const client = await resetClient();
    return unwrap(await client.callTool({name, arguments: args})) as T;
  }
}

/** Whether a tool result is the core's structured error shape. */
export function isCoreError(
  value: unknown,
): value is {error: string} {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof (value as {error?: unknown}).error === 'string'
  );
}
