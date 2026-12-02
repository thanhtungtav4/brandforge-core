import {handleCore, str} from '@/lib/api';
import {resolveContradiction} from '@/lib/core/tools';

export async function POST(request: Request) {
  return handleCore(request, body =>
    resolveContradiction(
      str(body, 'brandId'),
      str(body, 'contradictionId'),
      str(body, 'chosenItemId'),
      str(body, 'note'),
    ),
  );
}
