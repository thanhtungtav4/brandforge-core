import {handleCore, str} from '@/lib/api';
import {fetchSitePages} from '@/lib/core/fetchSite';
import {addPackSource, type PackSourceKind} from '@/lib/core/tools';

const KINDS: PackSourceKind[] = ['own', 'competitor', 'genre', 'factual'];

/**
 * Add one source to a brand's research pack. For an OWN source the
 * UI asks for the site's pages to be fetched (fetchPages) — the
 * route runs the core's fetch_site.py CLI and rides the pages on
 * the add_pack_source call, which is what build_pack_proposals
 * later works from. Fetch failures surface as a normal {error}.
 */
export async function POST(request: Request) {
  return handleCore(request, async body => {
    const brandId = str(body, 'brandId');
    const url = str(body, 'url');
    const kind = str(body, 'kind') as PackSourceKind;
    if (!KINDS.includes(kind)) {
      return {error: `loại nguồn không hợp lệ: ${kind}`};
    }
    const verdict = str(body, 'qualityVerdict');
    if (verdict !== '' && verdict !== 'accept' && verdict !== 'reject') {
      return {error: `qualityVerdict không hợp lệ: ${verdict}`};
    }
    let pages: unknown[] | undefined;
    if (body.fetchPages === true) {
      if (kind !== 'own') {
        return {
          error:
            'Chỉ nguồn "site của brand" mới tải trang — các loại nguồn khác chỉ ghi nhận địa chỉ.',
        };
      }
      try {
        const fetched = await fetchSitePages(url);
        if (fetched.pages.length === 0) {
          return {
            error:
              'Không tải được trang nào từ địa chỉ này — kiểm tra lại URL hoặc mạng.',
          };
        }
        pages = fetched.pages;
      } catch (err) {
        return {
          error: `Tải trang thất bại: ${err instanceof Error ? err.message : String(err)}`,
        };
      }
    }
    return addPackSource({
      brandId,
      url,
      kind,
      legitimacyBasis: str(body, 'legitimacyBasis'),
      qualityVerdict: verdict === 'reject' ? 'reject' : 'accept',
      qualityReason: str(body, 'qualityReason'),
      pages,
    });
  });
}
