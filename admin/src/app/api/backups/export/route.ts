import {handleCore} from '@/lib/api';
import {exportCoreData} from '@/lib/core/tools';

/**
 * Take a fresh backup: the core snapshots every local store into
 * one timestamped zip in its backups dir (credential-pattern files
 * excluded and recorded, never archived).
 */
export async function POST(request: Request) {
  return handleCore(request, () => exportCoreData());
}
