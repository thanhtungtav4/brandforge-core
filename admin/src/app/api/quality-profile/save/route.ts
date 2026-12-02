import {handleCore, str} from '@/lib/api';
import {saveQualityProfile} from '@/lib/core/tools';

/** Save a CUSTOM Quality Profile for a format. Weights only —
 * floors and pass_total are the core's design constants and are
 * never sent from the UI. The core validates (exactly the 7 axes,
 * each in range, sum exactly 100) before writing. */
export async function POST(request: Request) {
  return handleCore(request, body => {
    const weights = body.weights;
    if (
      typeof weights !== 'object' ||
      weights === null ||
      Array.isArray(weights)
    ) {
      return Promise.resolve({
        error: 'weights phải là một object {trục: điểm}',
      });
    }
    return saveQualityProfile(
      str(body, 'format'),
      weights as Record<string, number>,
    );
  });
}
