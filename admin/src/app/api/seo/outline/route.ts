import {handleCore, str} from '@/lib/api';
import {proposeSeoOutline} from '@/lib/core/tools';

export async function POST(request: Request) {
  return handleCore(request, body => {
    const sections = Array.isArray(body.sections)
      ? (body.sections as Array<{
          heading: string;
          intent?: string;
          target_words?: number;
        }>)
      : [];
    return proposeSeoOutline(str(body, 'draftId'), sections);
  });
}
