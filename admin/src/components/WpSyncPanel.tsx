'use client';

import {useState} from 'react';
import {useRouter} from 'next/navigation';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import type {WpSyncReport} from '@/lib/core/tools';
import {errorOf, postJson} from '@/lib/ui';

/**
 * Pull the owner's WordPress edits back into the taste layer
 * (gap #6). The core GETs the live post and diffs it against the
 * exported draft — READ-ONLY against WordPress, nothing is ever
 * written to the site. A changed post becomes an "edited" taste
 * entry; the summary says exactly what happened per post.
 */
export function WpSyncPanel({
  brandId,
  draftId,
}: {
  brandId?: string;
  draftId?: string;
}) {
  const router = useRouter();
  const [syncing, setSyncing] = useState(false);
  const [report, setReport] = useState<WpSyncReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  const sync = async () => {
    setError(null);
    setReport(null);
    setSyncing(true);
    try {
      const result = await postJson('/api/wordpress/sync', {
        brandId: brandId ?? '',
        draftId: draftId ?? '',
      });
      const err = errorOf(result);
      if (err) return setError(err);
      setReport(result as unknown as WpSyncReport);
      router.refresh();
    } finally {
      setSyncing(false);
    }
  };

  const changed = report?.results.filter(r => r.changed).length ?? 0;
  const failed = report?.results.filter(r => r.error).length ?? 0;

  return (
    <VStack gap={2}>
      <Text type="supporting" color="secondary" display="block">
        Kiểm tra bản trên WordPress có khác bản đã xuất không — chỉ đọc,
        không ghi gì lên site. Chỗ khác nhau được nạp vào lớp gu như một
        verdict “đã sửa”.
      </Text>
      {error && <Banner status="error" title="Lỗi" description={error} />}
      {report && (
        <>
          <Banner
            status={failed > 0 ? 'warning' : 'success'}
            title={`Đã kiểm tra ${report.results.length} bài: ${changed} bài có thay đổi, ${failed} lỗi`}
          />
          <VStack gap={1}>
            {report.results.map((r, i) => (
              <Text key={i} type="supporting" display="block">
                Bài #{String(r.wp_post_id ?? '—')}:{' '}
                {r.error
                  ? `lỗi — ${r.error}`
                  : r.changed
                    ? `có thay đổi${
                        r.diff
                          ? ` (+${r.diff.words_added ?? 0} / −${r.diff.words_removed ?? 0} từ)`
                          : ''
                      } — đã nạp vào lớp gu`
                    : r.already_synced
                      ? 'đã đồng bộ trước đó'
                      : 'không đổi'}
              </Text>
            ))}
          </VStack>
        </>
      )}
      <HStack gap={2}>
        <Button
          label={syncing ? 'Đang đồng bộ…' : 'Đồng bộ bản sửa từ WordPress'}
          variant="secondary"
          size="sm"
          isLoading={syncing}
          clickAction={sync}
        />
      </HStack>
    </VStack>
  );
}
