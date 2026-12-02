import {handleCore} from '@/lib/api';
import {createBrandDraft} from '@/lib/core/tools';

/** The brand id becomes a URL segment in this admin
 * (/brands/<id>/...), so the manual path holds it to the slug
 * rule the form states: lowercase letters/digits, hyphens and
 * underscores, starting with a letter or digit. (The core itself
 * accepts more — it sanitises ids injectively for file storage —
 * but a brand id with spaces or capitals would break the app's
 * own routing, so the app boundary refuses it.) */
const BRAND_ID_PATTERN = /^[a-z0-9][a-z0-9_-]*$/;

/**
 * Manual brand creation (no website): the form assembles a
 * minimal brand draft document and the core validates +
 * persists it via create_brand_draft (create-only — an existing
 * brand is refused, never silently overwritten). Core
 * validation errors surface verbatim.
 */
export async function POST(request: Request) {
  return handleCore(request, body => {
    const draft = body.draft;
    if (
      typeof draft !== 'object' ||
      draft === null ||
      Array.isArray(draft)
    ) {
      return Promise.resolve({error: 'draft phải là một object'});
    }
    const brand = (draft as Record<string, unknown>).brand;
    const brandId =
      typeof brand === 'object' && brand !== null
        ? (brand as Record<string, unknown>).id
        : undefined;
    if (typeof brandId !== 'string' || !BRAND_ID_PATTERN.test(brandId)) {
      return Promise.resolve({
        error:
          'Mã brand phải là slug chữ thường: bắt đầu bằng chữ hoặc số, ' +
          'chỉ gồm chữ thường, số, dấu gạch ngang và gạch dưới.',
      });
    }
    return createBrandDraft(draft as Record<string, unknown>);
  });
}
