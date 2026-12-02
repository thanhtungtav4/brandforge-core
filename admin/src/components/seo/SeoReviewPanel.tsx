'use client';

import {useState} from 'react';
import {useRouter} from 'next/navigation';
import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {CheckboxInput} from '@astryxdesign/core/CheckboxInput';
import {Divider} from '@astryxdesign/core/Divider';
import {Heading, Text} from '@astryxdesign/core/Text';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Selector} from '@astryxdesign/core/Selector';
import {TextInput} from '@astryxdesign/core/TextInput';
import type {
  SeoProfile,
  SeoReadiness,
  SeoReview,
} from '@/lib/core/tools';
import {
  SEO_REVIEW_ITEM_STATUS_LABELS,
  SEO_STALE_REASON_LABELS,
  SEO_VERDICT_LABELS,
  formatDateTime,
} from '@/lib/labels';
import {errorOf, postJson} from '@/lib/ui';
import {SeoReasonsList} from './SeoReasons';

const REVIEWABLE_STATES = ['writing', 'reviewing'];

const ITEM_STATUS_OPTIONS = Object.entries(
  SEO_REVIEW_ITEM_STATUS_LABELS,
).map(([value, label]) => ({value, label}));

const VERDICT_OPTIONS = Object.entries(SEO_VERDICT_LABELS).map(
  ([value, label]) => ({value, label}),
);

interface ItemRow {
  key?: string;
  label: string;
  status: string;
  mandatory: boolean;
  note: string;
}

const DEFAULT_ROWS: ItemRow[] = [
  {key: 'intent_match', label: 'Đáp ứng ý định tìm kiếm đã duyệt', status: '', mandatory: true, note: ''},
  {key: 'claims_verified', label: 'Các nhận định đã được đối chiếu với nguồn', status: '', mandatory: true, note: ''},
  {key: 'cta_present', label: 'CTA phù hợp với bài và brand', status: '', mandatory: false, note: ''},
];

/** Checklist keys are derived from the label (the core requires
 * unique keys); collisions get a numeric suffix. */
function keyFor(label: string, used: Set<string>): string {
  const base =
    label
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/đ/g, 'd')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'muc';
  let key = base;
  let n = 2;
  while (used.has(key)) key = `${base}-${n++}`;
  used.add(key);
  return key;
}

function ReviewRecord({review}: {review: SeoReview}) {
  const invalidated = Boolean(review.invalidated_at);
  return (
    <VStack gap={1}>
      <HStack gap={2} vAlign="center" wrap="wrap">
        <Text weight="semibold">
          Review {formatDateTime(review.recorded_at)}
        </Text>
        <Badge
          label={SEO_VERDICT_LABELS[review.verdict] ?? review.verdict}
          variant={review.verdict === 'approved' ? 'success' : 'warning'}
        />
        {typeof review.outline_version === 'number' && (
          <Badge label={`Outline v${review.outline_version}`} variant="info" />
        )}
        {invalidated && <Badge label="Đã mất hiệu lực" variant="error" />}
      </HStack>
      {review.items.map(item => (
        <Text key={item.key} display="block">
          • {item.label}{' '}
          <Text type="supporting" color="secondary">
            — {SEO_REVIEW_ITEM_STATUS_LABELS[item.status] ?? item.status}
            {item.mandatory ? ' · bắt buộc' : ''}
            {item.note ? ` · ${item.note}` : ''}
          </Text>
        </Text>
      ))}
      {review.expert_review.required && (
        <Text type="supporting" display="block">
          Duyệt chuyên gia:{' '}
          {review.expert_review.status === 'done'
            ? `đã duyệt bởi ${review.expert_review.reviewer ?? ''} lúc ${formatDateTime(review.expert_review.reviewed_at)}`
            : 'đang chờ — điểm tự động không thay thế người có chuyên môn'}
        </Text>
      )}
      {invalidated && review.invalidation_reason && (
        <Text type="supporting" color="secondary" display="block">
          Mất hiệu lực: {review.invalidation_reason}
        </Text>
      )}
    </VStack>
  );
}

/** Review checklist + the ONE export-readiness decision. The
 * readiness block renders get_seo_export_readiness verbatim
 * (ready, or every reason with its code) — the same decision the
 * WordPress exporter enforces; nothing is re-derived here. */
export function SeoReviewPanel({
  draftId,
  profile,
  readiness,
  readinessError,
  expectedContentSha,
}: {
  draftId: string;
  profile: SeoProfile;
  readiness: SeoReadiness | null;
  readinessError: string | null;
  expectedContentSha?: string;
}) {
  const router = useRouter();
  const mandatoryItems = profile.review_requirements?.mandatory_items ?? [];
  const expertAlreadyRequired = profile.review_requirements?.expert_required ?? false;
  const [rows, setRows] = useState<ItemRow[]>(() =>
    mandatoryItems.length
      ? mandatoryItems.map(item => ({...item, status: '', mandatory: true, note: ''}))
      : DEFAULT_ROWS,
  );
  const [verdict, setVerdict] = useState('');
  const [expertRequired, setExpertRequired] = useState(false);
  const [expertStatus, setExpertStatus] = useState<string>('pending');
  const [expertReviewer, setExpertReviewer] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const canReview = REVIEWABLE_STATES.includes(profile.state);
  const needsExpert = expertAlreadyRequired || expertRequired;
  const approved = profile.outlines.find(version => version.status === 'approved');
  const canSave = Boolean(verdict && rows.some(row => row.label.trim() && row.status)
    && rows.every(row => !row.mandatory || (row.label.trim() && row.status))
    && (!needsExpert || expertStatus !== 'done' || expertReviewer.trim()));
  const status = profile.review_status;
  const reviews = [...profile.reviews].reverse();

  const setRow = (i: number, patch: Partial<ItemRow>) =>
    setRows(rs => rs.map((r, j) => (j === i ? {...r, ...patch} : r)));

  const record = async () => {
    setError(null);
    setSaving(true);
    try {
      const used = new Set(rows.flatMap(row => row.key ? [row.key] : []));
      const items = rows
        .filter(r => r.label.trim() && r.status)
        .map(r => ({
          key: r.key ?? keyFor(r.label.trim(), used),
          label: r.label.trim(),
          status: r.status as 'ok' | 'issue' | 'na',
          mandatory: r.mandatory,
          note: r.note.trim(),
        }));
      const res = await postJson('/api/seo/review', {
        draftId,
        items,
        verdict,
        expectedContentSha,
        expectedOutlineVersion: expectedContentSha ? approved?.version : undefined,
        expertReview: needsExpert
          ? {
              required: true,
              status: expertStatus,
              reviewer: expertReviewer.trim(),
            }
          : {required: false},
      });
      const err = errorOf(res);
      if (err) return setError(err);
      router.refresh();
    } catch (error) {
      setError(error instanceof Error ? error.message : 'Không ghi được review. Hãy thử lại.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <VStack gap={3}>
      <Heading level={3}>Review & điều kiện xuất</Heading>
      {profile.export ? (
        <Banner
          status="success"
          title={`Đã xuất thành bản nháp WordPress #${profile.export.wp_post_id}`}
          description={`${profile.export.site_url} · ${formatDateTime(profile.export.exported_at)} — bài ở trạng thái NHÁP, khách xem lại rồi mới đăng.`}
        />
      ) : readinessError ? (
        <Banner
          status="error"
          title="Không lấy được quyết định sẵn sàng xuất"
          description={readinessError}
        />
      ) : readiness ? (
        readiness.ready ? (
          <Banner
            status="success"
            title="Đủ điều kiện xuất WordPress"
            description="Mọi điều kiện core kiểm tra đều đạt. Dùng nút xuất ở mục “Xuất sang WordPress” bên dưới — core sẽ kiểm tra lại đúng quyết định này khi xuất."
          />
        ) : (
          <VStack gap={2}>
            <Text weight="semibold" display="block">
              Chưa xuất được — còn {readiness.reasons.length} điều kiện:
            </Text>
            <SeoReasonsList reasons={readiness.reasons} />
          </VStack>
        )
      ) : null}
      <Divider />
      {status.exists ? (
        <VStack gap={1}>
          <HStack gap={2} vAlign="center" wrap="wrap">
            <Text weight="semibold">Review hiện tại</Text>
            <Badge
              label={status.current ? 'Còn hiệu lực' : 'Đã cũ'}
              variant={status.current ? 'success' : 'warning'}
            />
          </HStack>
          {!status.current &&
            status.stale_reasons.map(code => (
              <Text key={code} type="supporting" display="block">
                • {SEO_STALE_REASON_LABELS[code] ?? code} ({code}) — ghi
                review mới với nội dung hiện tại.
              </Text>
            ))}
          {status.current && status.open_mandatory_items.length > 0 && (
            <Text type="supporting" display="block">
              Mục bắt buộc còn “có vấn đề”:{' '}
              {status.open_mandatory_items.join(', ')}
            </Text>
          )}
          {status.current && status.expert_blocking && (
            <Text type="supporting" display="block">
              Đang chờ duyệt chuyên gia.
            </Text>
          )}
        </VStack>
      ) : (
        <Text color="secondary" display="block">
          {status.stale_reasons[0] === 'review_invalidated'
            ? 'Review trước đã mất hiệu lực khi mở lại phân tích — cần review mới.'
            : 'Chưa có review nào cho bài này.'}
        </Text>
      )}
      {reviews.length > 0 && (
        <VStack gap={3}>
          {reviews.map((review, i) => (
            <VStack key={review.id} gap={3}>
              {i > 0 && <Divider />}
              <ReviewRecord review={review} />
            </VStack>
          ))}
        </VStack>
      )}
      {error && <Banner status="error" title="Lỗi" description={error} />}
      {canReview ? (
        <VStack gap={2}>
          <Divider />
          <Text weight="semibold" display="block">
            Ghi review mới
          </Text>
          <Text type="supporting" color="secondary" display="block">
            Review gắn với outline đã duyệt và nội dung hiện tại — sửa
            bài hoặc duyệt outline mới sau đó thì review này thành cũ
            và phải ghi lại.
          </Text>
          {rows.map((row, i) => {
            const locked = Boolean(row.key && row.mandatory);
            return (
            <VStack key={i} gap={2}>
              {i > 0 && <Divider />}
              {row.key ? <Text weight="semibold">{row.label}</Text> : (
                <TextInput
                  label={`Mục ${i + 1}`}
                  value={row.label}
                  onChange={v => setRow(i, {label: v})}
                />
              )}
              <HStack gap={2} wrap="wrap" vAlign="end">
                <Selector
                  label={row.mandatory ? 'Kết quả bắt buộc' : 'Kết quả'}
                  options={ITEM_STATUS_OPTIONS}
                  placeholder="Chọn kết quả"
                  value={row.status || undefined}
                  onChange={v => setRow(i, {status: v ?? ''})}
                />
                {!locked && <CheckboxInput
                  label="Bắt buộc"
                  value={row.mandatory}
                  onChange={v => setRow(i, {mandatory: v})}
                />}
                <TextInput
                  label="Ghi chú"
                  value={row.note}
                  onChange={v => setRow(i, {note: v})}
                />
                {!locked && rows.length > 1 && (
                  <Button
                    label="Bỏ mục"
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      setRows(rs => rs.filter((_, j) => j !== i))
                    }
                  />
                )}
              </HStack>
            </VStack>
            );
          })}
          <HStack gap={2} wrap="wrap" vAlign="end">
            <Button
              label="Thêm mục"
              variant="secondary"
              size="sm"
              onClick={() =>
                setRows(rs => [
                  ...rs,
                  {label: '', status: '', mandatory: false, note: ''},
                ])
              }
            />
            <Selector
              label="Kết luận review"
              options={VERDICT_OPTIONS}
              value={verdict || undefined}
              placeholder="Chọn kết luận"
              onChange={v => setVerdict(v ?? '')}
            />
          </HStack>
          <VStack gap={2}>
            <CheckboxInput
              label="Bài có claim cần chuyên gia duyệt (y tế, chuyên môn…)"
              value={needsExpert}
              isReadOnly={expertAlreadyRequired}
              onChange={v => setExpertRequired(v)}
            />
            {needsExpert && (
              <HStack gap={2} wrap="wrap" vAlign="end">
                <Selector
                  label="Trạng thái duyệt chuyên gia"
                  options={[
                    {value: 'pending', label: 'Đang chờ'},
                    {value: 'done', label: 'Đã duyệt'},
                  ]}
                  value={expertStatus}
                  onChange={v => setExpertStatus(v ?? 'pending')}
                />
                <TextInput
                  label="Người duyệt (bắt buộc khi đã duyệt)"
                  value={expertReviewer}
                  onChange={v => setExpertReviewer(v)}
                />
              </HStack>
            )}
          </VStack>
          <HStack gap={2}>
            <Button
              label={saving ? 'Đang ghi…' : 'Ghi review'}
              variant="primary"
              size="sm"
              isLoading={saving}
              isDisabled={!canSave}
              clickAction={record}
            />
          </HStack>
        </VStack>
      ) : (
        profile.state !== 'exported' && (
          <Text type="supporting" color="secondary" display="block">
            Review ghi được khi bài đang ở bước Viết / Review (đã có
            outline được duyệt và nội dung đã viết).
          </Text>
        )
      )}
    </VStack>
  );
}
