import {handleCore, str} from '@/lib/api';
import {decidePackItem} from '@/lib/core/tools';

export async function POST(request: Request) {
  return handleCore(request, body => {
    const decision = str(body, 'decision');
    if (decision !== 'approve' && decision !== 'edit' && decision !== 'reject') {
      return Promise.resolve({error: `decision không hợp lệ: ${decision}`});
    }
    const edited =
      body.editedPayload && typeof body.editedPayload === 'object'
        ? (body.editedPayload as Record<string, unknown>)
        : undefined;
    return decidePackItem(
      str(body, 'brandId'),
      str(body, 'itemId'),
      decision,
      edited,
      str(body, 'note'),
    );
  });
}
