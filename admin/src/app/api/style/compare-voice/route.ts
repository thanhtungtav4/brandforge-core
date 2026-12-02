import {handleCore, str} from '@/lib/api';
import {fetchSitePages} from '@/lib/core/fetchSite';
import {compareBrandVoice} from '@/lib/core/tools';

/** Compare two sites' voices: fetch both with the core's own
 * fetch_site CLI (the MCP server stays offline), then run the
 * core's compare_brand_voice over the fetched pages. */
export async function POST(request: Request) {
  return handleCore(request, async body => {
    const urlA = str(body, 'urlA');
    const urlB = str(body, 'urlB');
    const [siteA, siteB] = await Promise.all([
      fetchSitePages(urlA),
      fetchSitePages(urlB),
    ]);
    return compareBrandVoice(siteA.pages, siteB.pages);
  });
}
