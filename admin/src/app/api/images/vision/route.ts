import {handleCore, num, str} from '@/lib/api';
import {recordVisionCheck} from '@/lib/core/tools';

/** Record vision grades produced by the AI in the main app
 * (the only place that can actually see the image). The core
 * validates the 0/1/2 rubric; its errors surface verbatim. */
export async function POST(request: Request) {
  return handleCore(request, body =>
    recordVisionCheck({
      draftId: str(body, 'draftId'),
      imageId: str(body, 'imageId'),
      contentGrade: num(body, 'contentGrade'),
      styleGrade: num(body, 'styleGrade'),
      notes: str(body, 'notes'),
    }),
  );
}
