import {handleCore, str} from '@/lib/api';
import {recordSeoDirectionDecision} from '@/lib/core/tools';

export async function POST(request: Request) {
  return handleCore(request, body => {
    const decision = str(body, 'decision');
    if (decision !== 'approved' && decision !== 'rejected') {
      return Promise.resolve({
        error: `decision không hợp lệ: ${decision}`,
      });
    }
    return recordSeoDirectionDecision(
      str(body, 'draftId'),
      decision,
      str(body, 'note'),
    );
  });
}
