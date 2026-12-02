'use client';

import {useState} from 'react';
import {useRouter} from 'next/navigation';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Collapsible} from '@astryxdesign/core/Collapsible';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import type {GeoReport} from '@/lib/core/tools';
import {errorOf, postJson} from '@/lib/ui';

export function DraftGeoPanel({draftId, report, isCurrent}: {
  draftId: string;
  report?: GeoReport;
  isCurrent: boolean;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const check = async () => {
    setBusy(true);
    setError(null);
    try {
      const result = await postJson('/api/seo/geo', {draftId});
      const failure = errorOf(result);
      if (failure) return setError(failure);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không chạy được kiểm tra GEO.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Collapsible trigger="Gợi ý biên tập GEO" defaultIsOpen={false}>
      <VStack gap={2}>
        <Text color="secondary">Xem cách bài trả lời câu hỏi chính, trình bày dữ kiện và ghi nguồn.</Text>
        {error && <Banner status="error" title="Không kiểm tra được GEO" description={error} />}
        {report && !isCurrent && (
          <Banner status="warning" title="Báo cáo GEO cần kiểm tra lại"
            description="Chạy lại để lấy gợi ý cho nội dung hiện tại." />
        )}
        {report && isCurrent && (
          <VStack gap={2}>
            <Text>{report.geo_score === null ? 'Chưa đủ nội dung để chấm điểm.' : `Điểm tham khảo ${report.geo_score}/100`}</Text>
            {report.fixes.map((fix, index) => (
              <Text key={`${fix.section_id}:${fix.check}:${index}`}>{fix.section_id && `Mục ${fix.section_id} · `}{fix.suggestion}</Text>
            ))}
          </VStack>
        )}
        <HStack>
          <Button label={report ? 'Kiểm tra lại GEO' : 'Kiểm tra GEO'} isLoading={busy} clickAction={check} />
        </HStack>
      </VStack>
    </Collapsible>
  );
}
