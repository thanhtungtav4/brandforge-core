import {handleCore, str} from '@/lib/api';
import {deleteWordpressTarget} from '@/lib/core/tools';

/**
 * Remove one brand's WordPress target record. Only the
 * non-secret config goes; the Application Password lives in the
 * core's secrets store and is never touched (the core's result
 * states secrets_touched: false).
 */
export async function POST(request: Request) {
  return handleCore(request, body =>
    deleteWordpressTarget(str(body, 'brandId'), body.confirm === true),
  );
}
