import {handleCore, str} from '@/lib/api';
import {tagLibraryImage, type AiTags} from '@/lib/core/tools';

/**
 * Record AI tags onto one library entry. The tags are produced
 * OUTSIDE the admin (Ember / the host model — the side that can
 * actually see the image) and pasted in; the core validates the
 * fixed tag shape, stamps the record and stores it. The admin
 * itself never pretends to tag.
 */
export async function POST(request: Request) {
  return handleCore(request, body => {
    const raw = (body.aiTags ?? {}) as Partial<AiTags>;
    const phrases = (v: unknown): string[] =>
      Array.isArray(v)
        ? v.filter((x): x is string => typeof x === 'string')
        : [];
    const width = typeof body.width === 'number' ? body.width : 0;
    const height = typeof body.height === 'number' ? body.height : 0;
    return tagLibraryImage({
      brandId: str(body, 'brandId'),
      ref: str(body, 'ref'),
      aiTags: {
        subjects: phrases(raw.subjects),
        objects: phrases(raw.objects),
        scene: typeof raw.scene === 'string' ? raw.scene : '',
        colours: phrases(raw.colours),
        text_in_image: raw.text_in_image === true,
      },
      dimensions:
        width > 0 && height > 0 ? {width, height} : undefined,
    });
  });
}
