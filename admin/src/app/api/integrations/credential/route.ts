import {spawn} from 'node:child_process';
import path from 'node:path';
import {callTool, coreUrl, isCoreError} from '@/lib/core/client';

type Status = {configured: boolean; source: 'local' | 'environment' | 'none'; storage_identity: string};

function runHelper(input: Record<string, unknown>): Promise<Record<string, unknown>> {
  const coreDir = process.env.BRANDFORGE_CORE_DIR ?? path.resolve(process.cwd(), '..');
  const python = process.env.BRANDFORGE_CORE_PYTHON ?? path.join(coreDir, '.venv', 'bin', 'python');
  return new Promise((resolve, reject) => {
    const child = spawn(/*turbopackIgnore: true*/ python, [path.join(coreDir, 'integration_admin.py')], {cwd: coreDir, stdio: ['pipe', 'pipe', 'ignore']});
    let output = '';
    const timer = setTimeout(() => {child.kill(); reject(new Error('Không kết nối được bộ lưu cấu hình.'));}, 15000);
    child.stdout.on('data', chunk => {output += String(chunk); if (output.length > 8192) child.kill();});
    child.on('error', () => {clearTimeout(timer); reject(new Error('Không khởi động được bộ lưu cấu hình.'));});
    child.on('close', code => {
      clearTimeout(timer);
      try {if (code !== 0) throw new Error(); resolve(JSON.parse(output));}
      catch {reject(new Error('Không lưu được cấu hình trên máy chạy core.'));}
    });
    child.stdin.on('error', () => {});
    child.stdin.end(JSON.stringify(input));
  });
}

export async function POST(request: Request) {
  // Credentials are accepted only from this local admin, never forwarded to MCP.
  const origin = request.headers.get('origin');
  const local = new Set(['localhost', '127.0.0.1', '[::1]']);
  let originUrl: URL | null = null;
  try {originUrl = origin ? new URL(origin) : null;} catch { /* invalid origin */ }
  if (!originUrl || !['http:', 'https:'].includes(originUrl.protocol) ||
      !local.has(originUrl.hostname) || originUrl.host !== request.headers.get('host') ||
      !local.has(new URL(coreUrl()).hostname)) {
    return Response.json({error: 'Chỉ cấu hình thông tin kết nối từ admin và core trên máy này.'}, {status: 403});
  }
  try {
    const body = await request.json();
    const kind = body.kind === 'serpapi' || body.kind === 'wordpress' ? body.kind : '';
    const brandId = typeof body.brandId === 'string' ? body.brandId : '';
    const action = body.action;
    if (!kind || !['status', 'save', 'delete'].includes(action) || (kind === 'wordpress' && !brandId)) {
      return Response.json({error: 'Cấu hình không hợp lệ.'}, {status: 400});
    }
    const status = await callTool<Status | {error: string}>('integration_credential_status', {kind, brand_id: brandId});
    if (isCoreError(status)) return Response.json({error: status.error});
    if (action === 'status') return Response.json({configured: status.configured, source: status.source});
    if (status.source === 'environment') return Response.json({error: 'Thông tin này đang được đặt bằng biến môi trường. Hãy thay đổi ở đó trước.'});
    const result = await runHelper({kind, brand_id: brandId, action, value: body.value, storage_identity: status.storage_identity});
    if (typeof result.error === 'string') return Response.json({error: result.error});
    const verified = await callTool<Status | {error: string}>('integration_credential_status', {kind, brand_id: brandId});
    if (isCoreError(verified) || verified.configured !== (action === 'save')) {
      return Response.json({error: 'Đã ghi cấu hình nhưng core chưa nhận thay đổi. Kiểm tra biến môi trường của core.'});
    }
    return Response.json({configured: verified.configured, source: verified.source});
  } catch {
    return Response.json({error: 'Không thể cập nhật cấu hình. Kiểm tra kết nối core rồi thử lại.'}, {status: 502});
  }
}
