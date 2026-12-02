'use client';

import {useState} from 'react';
import {useRouter} from 'next/navigation';
import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Link} from '@astryxdesign/core/Link';
import {Text} from '@astryxdesign/core/Text';
import type {
  ImportedDraftInfo,
  WpImportResult,
  WpPostList,
  WpPostSummary,
} from '@/lib/core/tools';
import {errorOf, postJson} from '@/lib/ui';

const VERDICT_LABELS: Record<string, string> = {
  rewrite: 'Viết lại',
  audit_only: 'Chỉ audit',
  drop: 'Bỏ bài',
};

function coverageText(coverage?: number, low?: boolean) {
  if (coverage === undefined && low === undefined) return null;
  const pct =
    coverage !== undefined ? `${(coverage * 100).toFixed(1)}%` : null;
  return (
    <HStack gap={2} wrap="wrap" vAlign="center">
      {pct && (
        <Text type="supporting" color="secondary">
          Độ phủ chuyển đổi: {pct}
        </Text>
      )}
      {low && <Badge label="Độ phủ thấp" variant="warning" />}
    </HStack>
  );
}

/**
 * The WordPress posts browser / import picker (brand-scoped):
 * lists the posts on the brand's configured target and imports
 * one post at a time into a core draft. READ-ONLY against
 * WordPress — listing and importing only GET from the site; the
 * snapshot lives in the core. A post that already has a live
 * imported draft shows that draft (link + standing verdict)
 * instead of an import button; verdicts are set on the draft
 * page, never here, and nothing is exported from this panel.
 */
export function WpPostsPanel({
  brandId,
  siteUrl,
  credentialsConfigured,
  initialPosts,
  listError,
  imported,
}: {
  brandId: string;
  siteUrl: string;
  credentialsConfigured: boolean;
  initialPosts: WpPostSummary[] | null;
  listError: string | null;
  imported: Record<number, ImportedDraftInfo>;
}) {
  const router = useRouter();
  const [posts, setPosts] = useState<WpPostSummary[] | null>(initialPosts);
  const [loadError, setLoadError] = useState<string | null>(listError);
  const [reloading, setReloading] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [rowErrors, setRowErrors] = useState<Record<number, string>>({});
  const [results, setResults] = useState<Record<number, WpImportResult>>(
    {},
  );

  const reload = async () => {
    setReloading(true);
    try {
      const res = await postJson('/api/wordpress/posts', {brandId});
      const err = errorOf(res);
      if (err) return setLoadError(err);
      const list = res as unknown as WpPostList;
      setPosts(list.posts);
      setLoadError(null);
    } finally {
      setReloading(false);
    }
  };

  const importPost = async (post: WpPostSummary) => {
    setBusyId(post.wp_post_id);
    setRowErrors(prev => {
      const next = {...prev};
      delete next[post.wp_post_id];
      return next;
    });
    try {
      const res = await postJson('/api/wordpress/import', {
        brandId,
        wpPostId: post.wp_post_id,
      });
      const err = errorOf(res);
      if (err) {
        // The core's refusal verbatim — a duplicate import names
        // the draft that already holds this post.
        return setRowErrors(prev => ({...prev, [post.wp_post_id]: err}));
      }
      setResults(prev => ({
        ...prev,
        [post.wp_post_id]: res as unknown as WpImportResult,
      }));
      router.refresh();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <VStack gap={3}>
      <HStack gap={2} wrap="wrap" vAlign="center">
        <Text display="block">
          Đích: <Text weight="semibold">{siteUrl}</Text>
        </Text>
        {posts && (
          <Badge label={`${posts.length} bài`} variant="neutral" />
        )}
        <Button
          label={reloading ? 'Đang tải…' : 'Tải lại danh sách'}
          variant="ghost"
          size="sm"
          isLoading={reloading}
          clickAction={reload}
        />
      </HStack>
      {!credentialsConfigured && (
        <Text type="supporting" color="secondary" display="block">
          Chưa có Application Password trong core — danh sách chỉ gồm
          các bài đã đăng (public view).
        </Text>
      )}
      <Text type="supporting" color="secondary" display="block">
        Nhập một bài về thành bản nháp trong core để audit và viết
        lại — chỉ đọc từ WordPress, bài gốc không bị đụng vào.
        Verdict đặt ở trang của bản nháp sau khi nhập.
      </Text>

      {loadError && (
        <Banner status="error" title="Không liệt kê được bài" description={loadError} />
      )}
      {posts !== null && posts.length === 0 && !loadError && (
        <Text color="secondary" display="block">
          Site chưa có bài nào ở trạng thái đã đăng.
        </Text>
      )}

      <VStack gap={3}>
        {(posts ?? []).map(post => {
          const info = imported[post.wp_post_id];
          const result = results[post.wp_post_id];
          const rowError = rowErrors[post.wp_post_id];
          return (
            <VStack key={post.wp_post_id} gap={1}>
              <HStack gap={2} wrap="wrap" vAlign="center">
                <Text weight="semibold">{post.title || '(không tiêu đề)'}</Text>
                <Badge label={post.status} variant="neutral" />
                <Badge label={`#${post.wp_post_id}`} variant="neutral" />
                {(info || result) && (
                  <Badge label="Đã nhập" variant="success" />
                )}
              </HStack>
              <Text type="supporting" color="secondary" display="block">
                {post.date &&
                  `Đăng ${new Date(post.date).toLocaleString('vi-VN')} · `}
                <Link href={post.link}>Mở trên WordPress</Link>
              </Text>

              {result ? (
                <VStack gap={1}>
                  <Text type="supporting" display="block">
                    Đã nhập thành{' '}
                    <Link href={`/drafts/${result.draft_id}`}>
                      bản nháp {result.draft_id}
                    </Link>{' '}
                    — {result.sections} mục, {result.word_count} từ.
                  </Text>
                  {coverageText(result.coverage, result.low_coverage)}
                  {result.warnings.map((w, i) => (
                    <Text key={i} type="supporting" color="secondary" display="block">
                      {w}
                    </Text>
                  ))}
                </VStack>
              ) : info ? (
                <VStack gap={1}>
                  <Text type="supporting" display="block">
                    Bản nháp:{' '}
                    <Link href={`/drafts/${info.draft_id}`}>
                      {info.draft_id}
                    </Link>{' '}
                    — verdict:{' '}
                    {info.verdict
                      ? (VERDICT_LABELS[info.verdict] ?? info.verdict)
                      : 'chưa có (đặt ở trang bản nháp)'}
                  </Text>
                  {coverageText(info.coverage, info.low_coverage)}
                </VStack>
              ) : (
                <HStack gap={2}>
                  <Button
                    label={
                      busyId === post.wp_post_id
                        ? 'Đang nhập…'
                        : 'Nhập bài này'
                    }
                    variant="secondary"
                    size="sm"
                    isLoading={busyId === post.wp_post_id}
                    isDisabled={busyId !== null}
                    clickAction={() => importPost(post)}
                  />
                </HStack>
              )}
              {rowError && (
                <Banner status="error" title="Không nhập được" description={rowError} />
              )}
            </VStack>
          );
        })}
      </VStack>
    </VStack>
  );
}
