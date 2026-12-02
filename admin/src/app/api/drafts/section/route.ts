import {handleCore, num, str} from '@/lib/api';
import {saveSection} from '@/lib/core/tools';

/** Save ONE section of a draft. intent/target_words travel as
 * null when the editor left them untouched, so the core keeps
 * the stored values instead of wiping them (its R8 rule). */
export async function POST(request: Request) {
  return handleCore(request, body => {
    const intent = str(body, 'intent');
    const target = num(body, 'targetWords');
    return saveSection({
      draftId: str(body, 'draftId'),
      sectionId: str(body, 'sectionId'),
      heading: str(body, 'heading'),
      text: str(body, 'text'),
      intent: body.intentEdited === true ? intent : undefined,
      targetWords:
        body.targetEdited === true && target > 0 ? target : undefined,
    });
  });
}
