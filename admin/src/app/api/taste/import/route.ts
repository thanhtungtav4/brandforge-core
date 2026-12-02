import {mkdir, writeFile} from 'node:fs/promises';
import path from 'node:path';
import {handleCore, str} from '@/lib/api';
import {importTasteArticles} from '@/lib/core/tools';

/**
 * Import pasted/uploaded article texts into a brand's taste
 * store (round 9). The core's import_taste_articles reads FILES,
 * so this route first writes each text into the core's taste
 * inbox — data/taste_inbox/<brandId>/<article-slug>.md, next to
 * the image_library_inbox convention — then passes the paths.
 * The file name derives from the article's name, so re-importing
 * the same-named article reuses the same ref and the core treats
 * it as a no-op (verdicts are never reset by an import).
 *
 * The response carries the written refs so the client can offer
 * the per-article verdict controls for exactly these articles.
 */

function coreDir(): string {
  return (
    process.env.BRANDFORGE_CORE_DIR ??
    path.resolve(process.cwd(), '..')
  );
}

function slugify(name: string, fallback: string): string {
  const slug = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
  return slug || fallback;
}

interface IncomingArticle {
  name: string;
  text: string;
}

export async function POST(request: Request) {
  return handleCore(request, async body => {
    const brandId = str(body, 'brandId');
    if (!/^[a-z0-9][a-z0-9-_]*$/.test(brandId)) {
      return {error: `brandId không hợp lệ: ${brandId}`};
    }
    const raw = Array.isArray(body.articles) ? body.articles : [];
    const articles: IncomingArticle[] = raw
      .filter(
        (a): a is Record<string, unknown> =>
          typeof a === 'object' && a !== null,
      )
      .map(a => ({
        name: typeof a.name === 'string' ? a.name : '',
        text: typeof a.text === 'string' ? a.text : '',
      }))
      .filter(a => a.text.trim());
    if (articles.length === 0) {
      return {error: 'Chưa có bài nào có nội dung để nạp.'};
    }
    const inbox = path.join(coreDir(), 'data', 'taste_inbox', brandId);
    await mkdir(/*turbopackIgnore: true*/ inbox, {recursive: true});
    const files: Array<{name: string; ref: string}> = [];
    for (const [i, article] of articles.entries()) {
      const fileName = `${slugify(article.name, `bai-${i + 1}`)}.md`;
      const ref = path.join(inbox, fileName);
      await writeFile(/*turbopackIgnore: true*/ ref, article.text, 'utf-8');
      files.push({name: article.name || fileName, ref});
    }
    const result = await importTasteArticles(
      brandId,
      files.map(f => f.ref),
    );
    if ('error' in result) return result;
    return {...result, files};
  });
}
