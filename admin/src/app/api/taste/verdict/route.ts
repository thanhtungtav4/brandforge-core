import {handleCore, str} from '@/lib/api';
import {markArticleVerdict} from '@/lib/core/tools';

export async function POST(request: Request) {
  return handleCore(request, body => {
    const verdict = str(body, 'verdict');
    if (verdict !== 'approved_unchanged' && verdict !== 'edited') {
      return Promise.resolve({error: `verdict không hợp lệ: ${verdict}`});
    }
    return markArticleVerdict({
      brandId: str(body, 'brandId'),
      verdict,
      draftId: str(body, 'draftId'),
      fileRef: str(body, 'fileRef'),
      editedText: str(body, 'editedText'),
      note: str(body, 'note'),
    });
  });
}
