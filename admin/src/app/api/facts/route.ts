import {handleCore, str} from '@/lib/api';
import {saveFacts} from '@/lib/core/tools';

/**
 * Save a brand's facts document through the core's save_facts
 * path (schema-checked before writing). The whole document
 * travels in `facts` — the form assembles it, the core validates.
 */
export async function POST(request: Request) {
  return handleCore(request, body => {
    const doc = body.facts;
    if (typeof doc !== 'object' || doc === null || Array.isArray(doc)) {
      return Promise.resolve({
        error: 'facts phải là một object (tài liệu sự kiện của brand)',
      });
    }
    return saveFacts(
      str(body, 'brandId'),
      doc as Record<string, unknown>,
    );
  });
}
