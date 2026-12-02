import {handleCore, str} from '@/lib/api';
import {restoreCoreData} from '@/lib/core/tools';

/**
 * Restore one backup archive into the live stores. The UI always
 * dry-runs first ("Xem trước"); a real restore sends confirm=true
 * and the core snapshots the current stores as a pre-restore-*
 * archive before writing anything.
 */
export async function POST(request: Request) {
  return handleCore(request, body =>
    restoreCoreData(str(body, 'name'), {
      confirm: body.confirm === true,
      dryRun: body.dryRun === true,
    }),
  );
}
