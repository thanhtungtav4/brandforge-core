import {handleCore, str} from '@/lib/api';
import {deleteBackup} from '@/lib/core/tools';

/**
 * Delete one backup archive. Bare .zip filename only — the core
 * applies restore's traversal discipline before looking anything
 * up. The UI confirms in a dialog before sending confirm=true.
 */
export async function POST(request: Request) {
  return handleCore(request, body =>
    deleteBackup(str(body, 'name'), body.confirm === true),
  );
}
