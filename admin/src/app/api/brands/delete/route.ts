import {handleCore, str} from '@/lib/api';
import {deleteBrand} from '@/lib/core/tools';

/**
 * Delete one brand's draft document — guarded in the core:
 * moc-brew refused outright, dependent stores returned as
 * blockers, nothing cascade-deleted. The UI previews first
 * (confirm=false) so the dialog can show the blocker list or
 * what would be deleted.
 */
export async function POST(request: Request) {
  return handleCore(request, body =>
    deleteBrand(str(body, 'brandId'), body.confirm === true),
  );
}
