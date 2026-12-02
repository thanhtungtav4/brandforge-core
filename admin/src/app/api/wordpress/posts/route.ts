import {handleCore, str} from '@/lib/api';
import {listWordpressPosts} from '@/lib/core/tools';

/**
 * List the brand's WordPress posts for the import picker. The core
 * only GETs from WordPress — this route can never write to a site.
 */
export async function POST(request: Request) {
  return handleCore(request, body =>
    listWordpressPosts(str(body, 'brandId'), str(body, 'status')),
  );
}
