'use client';

import {useMemo, useState} from 'react';
import {useRouter} from 'next/navigation';
import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading, Text} from '@astryxdesign/core/Text';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Link} from '@astryxdesign/core/Link';
import {Table} from '@astryxdesign/core/Table';
import type {TableColumn} from '@astryxdesign/core/Table';
import type {
  ApplyReport,
  Pack,
  PackContradiction,
  PackSource,
} from '@/lib/core/tools';
import {
  FACT_FIELD_LABELS,
  ITEM_KIND_LABELS,
  SOURCE_KIND_LABELS,
  displayValue,
  itemSummaryText,
} from '@/lib/labels';
import {errorOf, postJson} from '@/lib/ui';
import {AddSourcePanel} from './AddSourcePanel';
import {PackItemCard, type CorpusOption} from './PackItemCard';

const KIND_ORDER = [
  'brand_rule',
  'fact',
  'style_candidate',
  'persona_frame',
  'corpus_choice',
] as const;

/**
 * An open contradiction is a DECISION the owner must make, so its
 * controls live in a plain Card — always rendered, never hidden
 * inside a collapsible Banner (review H1: the Banner's children
 * were absent from the DOM until its chevron was clicked, and two
 * price items sat locked behind a control nobody could find).
 */
function ContradictionCard({
  brandId,
  contradiction,
  pack,
}: {
  brandId: string;
  contradiction: PackContradiction;
  pack: Pack;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [resolvingId, setResolvingId] = useState<string | null>(null);
  const itemById = useMemo(
    () => new Map(pack.items.map(i => [i.id, i])),
    [pack.items],
  );

  const resolve = async (chosenItemId: string) => {
    setError(null);
    setResolvingId(chosenItemId);
    try {
      const result = await postJson('/api/pack/resolve', {
        brandId,
        contradictionId: contradiction.id,
        chosenItemId,
      });
      const err = errorOf(result);
      if (err) {
        setError(err);
        return;
      }
      router.refresh();
    } finally {
      setResolvingId(null);
    }
  };

  return (
    <Card padding={4}>
      <VStack gap={3}>
        <HStack gap={2} vAlign="center">
          <Badge label="Mâu thuẫn chưa xử lý" variant="error" />
          <Heading level={3}>
            {FACT_FIELD_LABELS[contradiction.field] ?? contradiction.field}
          </Heading>
        </HStack>
        <Text display="block">
          Các giá trị dưới đây cùng mô tả một trường nhưng khác nhau.
          Chọn MỘT giá trị — giá trị được chọn sẽ được duyệt, các giá trị
          còn lại bị bỏ và chỉ còn trong lịch sử gói. Khi mâu thuẫn còn
          mở, các mục liên quan bị khóa duyệt.
        </Text>
        <VStack gap={2}>
          {contradiction.values.map(v => {
            const item = itemById.get(v.item_id);
            const busy = resolvingId !== null;
            return (
              <HStack key={v.item_id} gap={3} vAlign="center">
                <Text display="block">
                  <Text weight="semibold">
                    {item ? displayValue(item.payload.value) : displayValue(v.value)}
                  </Text>
                  {item?.provenance.note ? (
                    <Text color="secondary"> — {item.provenance.note}</Text>
                  ) : null}
                </Text>
                <Button
                  label={
                    resolvingId === v.item_id
                      ? 'Đang chọn…'
                      : 'Chọn giá trị này'
                  }
                  variant="primary"
                  size="sm"
                  isLoading={resolvingId === v.item_id}
                  isDisabled={busy && resolvingId !== v.item_id}
                  clickAction={() => resolve(v.item_id)}
                />
              </HStack>
            );
          })}
        </VStack>
        {error && <Text color="secondary">Lỗi: {error}</Text>}
      </VStack>
    </Card>
  );
}

const sourceColumns: Array<TableColumn<PackSource>> = [
  {
    key: 'url',
    header: 'Nguồn',
    renderCell: s => <Link href={s.url}>{s.url}</Link>,
  },
  {
    key: 'kind',
    header: 'Loại',
    renderCell: s => SOURCE_KIND_LABELS[s.kind] ?? s.kind,
  },
  {
    key: 'quality',
    header: 'Cổng chất lượng',
    renderCell: s => (
      <Badge
        label={s.quality.verdict === 'accept' ? 'Chấp nhận' : 'Loại'}
        variant={s.quality.verdict === 'accept' ? 'success' : 'error'}
      />
    ),
  },
  {
    key: 'basis',
    header: 'Căn cứ hợp lệ / lý do',
    renderCell: s =>
      s.quality.verdict === 'reject'
        ? s.quality.reason
        : s.legitimacy_basis || s.quality.reason || '—',
  },
];

export function PackReview({
  brandId,
  pack,
  corpora,
}: {
  brandId: string;
  pack: Pack;
  corpora: CorpusOption[];
}) {
  const router = useRouter();
  const [applyReport, setApplyReport] = useState<ApplyReport | null>(null);
  const [applyError, setApplyError] = useState<string | null>(null);
  const [applying, setApplying] = useState(false);

  const itemById = useMemo(
    () => new Map(pack.items.map(i => [i.id, i])),
    [pack.items],
  );
  const labelOf = (itemId: string) => {
    const item = itemById.get(itemId);
    return item ? itemSummaryText(item) : 'Mục cấu hình';
  };

  const openContradictions = pack.contradictions.filter(
    c => c.status === 'open',
  );
  const resolvedContradictions = pack.contradictions.filter(
    c => c.status === 'resolved',
  );
  const openIds = new Set(openContradictions.map(c => c.id));

  const readyToApply = pack.items.filter(
    i =>
      (i.status === 'approved' || i.status === 'edited') &&
      !(i.contradiction_id && openIds.has(i.contradiction_id)),
  );

  const apply = async () => {
    setApplyError(null);
    setApplying(true);
    try {
      const result = await postJson<ApplyReport | {error: string}>(
        '/api/pack/apply',
        {brandId},
      );
      const err = errorOf(result);
      if (err) {
        setApplyError(err);
        return;
      }
      setApplyReport(result as ApplyReport);
      router.refresh();
    } finally {
      setApplying(false);
    }
  };

  return (
    <VStack gap={4}>
      {openContradictions.length > 0 && (
        <VStack gap={2}>
          <Heading level={2}>Mâu thuẫn cần xử lý trước</Heading>
          {openContradictions.map(c => (
            <ContradictionCard
              key={c.id}
              brandId={brandId}
              contradiction={c}
              pack={pack}
            />
          ))}
        </VStack>
      )}

      <AddSourcePanel brandId={brandId} />

      <VStack gap={2}>
        <Heading level={2}>Nguồn tư liệu</Heading>
        <Table
          data={pack.sources}
          columns={sourceColumns}
          idKey="id"
          hasHover
          density="compact"
          emptyState={
            <EmptyState
              title="Chưa có nguồn nào"
              description="Thêm nguồn ở khung phía trên — nguồn “site của brand” có tải trang là nguyên liệu để dựng đề xuất."
              isCompact
            />
          }
        />
        {pack.quality_rejections.length > 0 && (
          <Text type="supporting" color="secondary" display="block">
            {pack.quality_rejections.length} nguồn đã bị loại ở cổng chất
            lượng — nguồn bị loại đóng góp 0 từ vào corpus và không sinh mục
            cấu hình nào.
          </Text>
        )}
      </VStack>

      {KIND_ORDER.map(kind => {
        const items = pack.items.filter(i => i.kind === kind);
        if (items.length === 0) return null;
        return (
          <VStack key={kind} gap={2}>
            <HStack gap={2} vAlign="center">
              <Heading level={2}>{ITEM_KIND_LABELS[kind]}</Heading>
              <Badge label={String(items.length)} variant="neutral" />
            </HStack>
            {items.map(item => (
              <PackItemCard
                key={item.id}
                brandId={brandId}
                item={item}
                lockedBy={
                  item.contradiction_id && openIds.has(item.contradiction_id)
                    ? item.contradiction_id
                    : null
                }
                corpora={corpora}
              />
            ))}
          </VStack>
        );
      })}

      {resolvedContradictions.length > 0 && (
        <VStack gap={2}>
          <Heading level={2}>Mâu thuẫn đã xử lý</Heading>
          {resolvedContradictions.map(c => {
            const chosen = c.resolution
              ? itemById.get(c.resolution.chosen_item_id)
              : undefined;
            return (
              <Text key={c.id} display="block">
                {FACT_FIELD_LABELS[c.field] ?? c.field}: đã chọn{' '}
                <Text weight="semibold">
                  {chosen
                    ? displayValue(chosen.payload.value)
                    : displayValue(c.resolution?.chosen_value)}
                </Text>
                {c.resolution?.note ? (
                  <Text color="secondary"> — {c.resolution.note}</Text>
                ) : null}
              </Text>
            );
          })}
        </VStack>
      )}

      <Card padding={4}>
        <VStack gap={2}>
          <Heading level={2}>Áp dụng vào cấu hình thật</Heading>
          <Text display="block">
            Chỉ các mục đã duyệt (hoặc đã sửa & duyệt) mới được ghi vào cấu
            hình đang sống, qua đúng các hàm lưu hiện có của core. Mục đang
            chờ duyệt, đã bỏ, hoặc đang dính mâu thuẫn mở sẽ không bao giờ
            được áp dụng.
          </Text>
          {readyToApply.length > 0 ? (
            <VStack gap={1}>
              <Text weight="semibold" display="block">
                Sẽ áp dụng {readyToApply.length} mục:
              </Text>
              {readyToApply.map(i => (
                <Text key={i.id} type="supporting" display="block">
                  · {itemSummaryText(i)}
                </Text>
              ))}
            </VStack>
          ) : (
            <Text color="secondary" display="block">
              Chưa có mục nào sẵn sàng áp dụng. Hãy duyệt ít nhất một mục ở
              trên.
            </Text>
          )}
          <HStack gap={2}>
            <Button
              label={applying ? 'Đang áp dụng…' : 'Áp dụng cấu hình'}
              variant="primary"
              isLoading={applying}
              isDisabled={readyToApply.length === 0}
              clickAction={apply}
            />
          </HStack>
          {applyError && (
            <Banner status="error" title="Áp dụng thất bại" description={applyError} />
          )}
          {applyReport && (
            <VStack gap={2}>
              <Banner
                status="success"
                title={`Đã áp dụng ${applyReport.applied.length} mục`}
                description={
                  applyReport.applied.length
                    ? applyReport.applied.map(labelOf).join('; ')
                    : 'Không có mục mới nào được áp dụng trong lần này.'
                }
              />
              {applyReport.blocked.map(b => (
                <Banner
                  key={b.item_id}
                  status="warning"
                  title={`Bị chặn: ${labelOf(b.item_id)}`}
                  description={b.reason}
                />
              ))}
              {applyReport.failed.map(f => (
                <Banner
                  key={f.item_id}
                  status="error"
                  title={`Thất bại: ${labelOf(f.item_id)}`}
                  description={f.error}
                />
              ))}
            </VStack>
          )}
        </VStack>
      </Card>
    </VStack>
  );
}
