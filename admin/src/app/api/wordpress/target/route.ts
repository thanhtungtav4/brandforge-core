import {handleCore, str} from '@/lib/api';
import {setWordpressTarget} from '@/lib/core/tools';

export async function POST(request: Request) {
  return handleCore(request, async body => {
    const category = body.defaultCategoryId;
    if (category !== undefined && category !== null &&
        (typeof category !== 'number' || !Number.isInteger(category) || category <= 0)) {
      return {error: 'Mã chuyên mục phải là số nguyên dương hoặc để trống.'};
    }
    return setWordpressTarget({
      brandId: str(body, 'brandId'),
      siteUrl: str(body, 'siteUrl'),
      username: str(body, 'username'),
      ...(typeof body.postType === 'string' ? {postType: body.postType} : {}),
      ...(category === null || typeof category === 'number' ? {defaultCategoryId: category} : {}),
    });
  });
}
