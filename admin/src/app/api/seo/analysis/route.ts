import {handleCore, str} from '@/lib/api';
import {saveSeoAnalysis, type SeoClaimInput} from '@/lib/core/tools';

export async function POST(request: Request) {
  return handleCore(request, body => {
    const claims = Array.isArray(body.claims)
      ? (body.claims as SeoClaimInput[])
      : [];
    return saveSeoAnalysis(str(body, 'draftId'), claims);
  });
}
