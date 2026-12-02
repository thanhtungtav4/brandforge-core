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
import {Link} from '@astryxdesign/core/Link';
import {ProgressBar} from '@astryxdesign/core/ProgressBar';
import {Selector} from '@astryxdesign/core/Selector';
import {TextInput} from '@astryxdesign/core/TextInput';
import type {SeoProfile, SeoSource} from '@/lib/core/tools';
import {
  SEO_PAGE_TYPE_LABELS,
  SEO_READ_STATUS_LABELS,
  SEO_READ_STATUS_VARIANTS,
  formatDateTime,
} from '@/lib/labels';
import {errorOf, postJson} from '@/lib/ui';
import {GoogleSearchForm} from './GoogleSearchForm';

const MUTABLE_STATES = ['collecting', 'analyzing'];
const EXCEPTION_STATES = [
  'collecting',
  'analyzing',
  'direction_review',
  'outline_review',
];

const READ_OPTIONS = ['read', 'partial', 'failed', 'excluded'].map(v => ({
  value: v,
  label: SEO_READ_STATUS_LABELS[v],
}));

const PAGE_TYPE_OPTIONS = Object.entries(SEO_PAGE_TYPE_LABELS).map(
  ([value, label]) => ({value, label}),
);

function rankLabel(source: SeoSource): string {
  return source.replaces_source_id
    ? `Thay thế · hạng ${source.observed_rank}`
    : `Hạng ${source.observed_rank}`;
}

/** One source row: the observation record, its read state (failures
 * stay visible, never hidden), and — while inputs are mutable —
 * the controls to record a read outcome or a replacement. */
function SourceCard({
  draftId,
  source,
  mutable,
}: {
  draftId: string;
  source: SeoSource;
  mutable: boolean;
}) {
  const router = useRouter();
  const [readStatus, setReadStatus] = useState<string>('read');
  const [reason, setReason] = useState('');
  const [pageType, setPageType] = useState<string | null>(
    source.page_type,
  );
  const [truncated, setTruncated] = useState(false);
  const [showReplace, setShowReplace] = useState(false);
  const [repUrl, setRepUrl] = useState('');
  const [repRank, setRepRank] = useState('');
  const [repTitle, setRepTitle] = useState('');
  const [repReason, setRepReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<'read' | 'replace' | null>(null);

  const recordRead = async () => {
    setError(null);
    setBusy('read');
    try {
      const res = await postJson('/api/seo/source/read', {
        draftId,
        sourceId: source.source_id,
        readStatus,
        reason,
        contentTruncated: truncated,
        pageType: pageType ?? '',
      });
      const err = errorOf(res);
      if (err) return setError(err);
      setReason('');
      router.refresh();
    } finally {
      setBusy(null);
    }
  };

  const addReplacement = async () => {
    setError(null);
    setBusy('replace');
    try {
      const res = await postJson('/api/seo/source/replace', {
        draftId,
        replacesSourceId: source.source_id,
        url: repUrl.trim(),
        observedRank: Number(repRank),
        reason: repReason.trim(),
        title: repTitle.trim(),
      });
      const err = errorOf(res);
      if (err) return setError(err);
      setShowReplace(false);
      router.refresh();
    } finally {
      setBusy(null);
    }
  };

  const canReplace =
    mutable &&
    (source.read_status === 'failed' || source.read_status === 'excluded');

  return (
    <VStack gap={2}>
      <HStack gap={2} vAlign="center" wrap="wrap">
        <Badge label={rankLabel(source)} variant="info" />
        <Badge
          label={
            SEO_READ_STATUS_LABELS[source.read_status] ??
            source.read_status
          }
          variant={
            SEO_READ_STATUS_VARIANTS[source.read_status] ?? 'neutral'
          }
        />
        {source.page_type && (
          <Badge
            label={SEO_PAGE_TYPE_LABELS[source.page_type] ?? source.page_type}
            variant="neutral"
          />
        )}
        {source.content_truncated && (
          <Badge label="Nội dung bị cắt" variant="warning" />
        )}
      </HStack>
      <Text display="block">
        {source.title ? (
          <Text weight="semibold">{source.title} — </Text>
        ) : null}
        <Link href={source.url}>{source.url}</Link>
      </Text>
      <Text type="supporting" color="secondary" display="block">
        Quan sát lúc {formatDateTime(source.observed_at)} ·{' '}
        {source.entry_source === 'serpapi' ? 'tìm qua SerpApi' : 'nhập thủ công'}
        {source.read_at &&
          ` · đọc lúc ${formatDateTime(source.read_at)}`}
        {source.read_events.length > 0 &&
          ` · ${source.read_events.length} lần ghi trạng thái`}
      </Text>
      {source.read_reason && (
        <Text type="supporting" display="block">
          Lý do trạng thái đọc: {source.read_reason}
        </Text>
      )}
      {source.replaces_source_id && (
        <Text type="supporting" color="secondary" display="block">
          Nguồn thay thế — lý do: {source.replacement_reason}. Bản ghi
          gốc vẫn giữ nguyên, nguồn này không tự nhận là top 5 ban
          đầu.
        </Text>
      )}
      {source.read_status === 'failed' && (
        <Banner
          status="error"
          title="Nguồn này đọc lỗi"
          description={
            source.read_reason ||
            'Không đọc được nội dung — ghi nguồn thay thế hoặc loại nguồn này.'
          }
        />
      )}
      {error && <Banner status="error" title="Lỗi" description={error} />}
      {mutable && (
        <VStack gap={2}>
          <HStack gap={2} wrap="wrap" vAlign="end">
            <Selector
              label="Trạng thái đọc"
              options={READ_OPTIONS}
              value={readStatus}
              onChange={v => setReadStatus(v ?? 'read')}
            />
            <Selector
              label="Loại trang"
              options={PAGE_TYPE_OPTIONS}
              value={pageType}
              onChange={v => setPageType(v)}
              hasClear
              placeholder="Chưa rõ"
            />
            <TextInput
              label="Lý do (bắt buộc khi lỗi/loại)"
              value={reason}
              onChange={v => setReason(v)}
            />
          </HStack>
          <HStack gap={2} vAlign="center">
            <CheckboxInput
              label="Nội dung bị cắt (partial)"
              value={truncated}
              onChange={v => setTruncated(v)}
            />
            <Button
              label={busy === 'read' ? 'Đang ghi…' : 'Ghi trạng thái đọc'}
              variant="secondary"
              size="sm"
              isLoading={busy === 'read'}
              clickAction={recordRead}
            />
            {canReplace && !showReplace && (
              <Button
                label="Ghi nguồn thay thế"
                variant="ghost"
                size="sm"
                onClick={() => setShowReplace(true)}
              />
            )}
          </HStack>
          {showReplace && (
            <VStack gap={2}>
              <Text type="supporting" color="secondary" display="block">
                Nguồn thay thế là bản ghi MỚI liên kết với nguồn gốc —
                nguồn gốc không bị sửa hay xóa.
              </Text>
              <TextInput
                label="URL nguồn thay thế"
                value={repUrl}
                onChange={v => setRepUrl(v)}
              />
              <HStack gap={2} wrap="wrap">
                <TextInput
                  label="Hạng quan sát được"
                  placeholder="ví dụ: 6"
                  value={repRank}
                  onChange={v => setRepRank(v)}
                />
                <TextInput
                  label="Tiêu đề (nếu có)"
                  value={repTitle}
                  onChange={v => setRepTitle(v)}
                />
              </HStack>
              <TextInput
                label="Lý do thay thế (bắt buộc)"
                value={repReason}
                onChange={v => setRepReason(v)}
              />
              <HStack gap={2}>
                <Button
                  label={busy === 'replace' ? 'Đang ghi…' : 'Lưu nguồn thay thế'}
                  variant="primary"
                  size="sm"
                  isLoading={busy === 'replace'}
                  isDisabled={
                    !repUrl.trim() ||
                    !repRank.trim() ||
                    !repReason.trim()
                  }
                  clickAction={addReplacement}
                />
                <Button
                  label="Hủy"
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowReplace(false)}
                />
              </HStack>
            </VStack>
          )}
        </VStack>
      )}
    </VStack>
  );
}

/** Sources + sufficiency: the 5 observed results, how many were
 * actually read, and the recorded-exception path for proceeding
 * with fewer — labelled honestly, never as "đủ 5 bài". */
export function SeoSourcesPanel({
  draftId,
  profile,
}: {
  draftId: string;
  profile: SeoProfile;
}) {
  const router = useRouter();
  const [url, setUrl] = useState('');
  const [rank, setRank] = useState('');
  const [title, setTitle] = useState('');
  const [exceptionReason, setExceptionReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<'add' | 'exception' | null>(null);

  const mutable = MUTABLE_STATES.includes(profile.state);
  const suf = profile.sufficiency;
  const exception = profile.shortfall_exception;
  const canRecordException =
    suf.shortfall &&
    !exception &&
    suf.read_count >= 1 &&
    EXCEPTION_STATES.includes(profile.state);

  const addSource = async () => {
    setError(null);
    setBusy('add');
    try {
      const res = await postJson('/api/seo/source', {
        draftId,
        url: url.trim(),
        observedRank: Number(rank),
        title: title.trim(),
      });
      const err = errorOf(res);
      if (err) return setError(err);
      setUrl('');
      setRank('');
      setTitle('');
      router.refresh();
    } finally {
      setBusy(null);
    }
  };

  const recordException = async () => {
    setError(null);
    setBusy('exception');
    try {
      const res = await postJson('/api/seo/exception', {
        draftId,
        reason: exceptionReason.trim(),
      });
      const err = errorOf(res);
      if (err) return setError(err);
      setExceptionReason('');
      router.refresh();
    } finally {
      setBusy(null);
    }
  };

  return (
    <VStack gap={3}>
      <Heading level={3}>Nguồn — 5 kết quả Google đầu tiên</Heading>
      {profile.sources.length === 0 && !profile.analysis && mutable && (
        <GoogleSearchForm draftId={draftId} keyword={profile.keyword} />
      )}
      <ProgressBar
        label="Nguồn đã đọc (đọc một phần vẫn tính, và luôn được ghi rõ)"
        value={suf.read_count}
        max={suf.required_sources}
        hasValueLabel
        formatValueLabel={() =>
          `${suf.read_count}/${suf.required_sources} nguồn đã đọc · đọc đủ ${suf.full_read_count}`
        }
        variant={suf.shortfall ? 'warning' : 'success'}
      />
      {suf.shortfall && !exception && (
        <Banner
          status="warning"
          title={`Chưa đủ nguồn: mới đọc ${suf.read_count}/${suf.required_sources}`}
          description="Đọc thêm nguồn, hoặc ghi ngoại lệ có lý do để đi tiếp với ít nguồn hơn. Ngoại lệ không biến hồ sơ này thành “đã phân tích đủ 5 bài”."
        />
      )}
      {exception && (
        <Banner
          status="warning"
          title="Đã ghi ngoại lệ thiếu nguồn"
          description={`Lý do: ${exception.reason} — tại thời điểm xác nhận mới đọc ${exception.read_count_at_confirmation} nguồn. Hồ sơ này KHÔNG được coi là đã phân tích đủ 5 bài.`}
        />
      )}
      {canRecordException && (
        <VStack gap={2}>
          <TextInput
            label="Lý do đi tiếp với ít hơn 5 nguồn (bắt buộc)"
            value={exceptionReason}
            onChange={v => setExceptionReason(v)}
          />
          <HStack gap={2}>
            <Button
              label={
                busy === 'exception'
                  ? 'Đang ghi…'
                  : 'Xác nhận ngoại lệ thiếu nguồn'
              }
              variant="secondary"
              size="sm"
              isLoading={busy === 'exception'}
              isDisabled={!exceptionReason.trim()}
              clickAction={recordException}
            />
          </HStack>
        </VStack>
      )}
      {suf.shortfall && !exception && suf.read_count === 0 && (
        <Text type="supporting" color="secondary" display="block">
          Chưa ghi được ngoại lệ: cần ít nhất 1 nguồn đã đọc — với 0
          nguồn không có gì để phân tích.
        </Text>
      )}
      {error && <Banner status="error" title="Lỗi" description={error} />}
      {profile.sources.length === 0 ? (
        <Text color="secondary" display="block">
          Chưa ghi nguồn nào. Tìm từ khóa trên Google rồi nhập 5 kết
          quả organic đầu tiên bạn thấy (không tính quảng cáo và AI
          overview).
        </Text>
      ) : (
        <VStack gap={3}>
          {profile.sources.map((source, i) => (
            <VStack key={source.source_id} gap={3}>
              {i > 0 && <Divider />}
              <SourceCard
                draftId={draftId}
                source={source}
                mutable={mutable}
              />
            </VStack>
          ))}
        </VStack>
      )}
      {mutable && (
        <VStack gap={2}>
          <Divider />
          <Text weight="semibold" display="block">
            Thêm kết quả quan sát được
          </Text>
          <TextInput
            label="URL"
            placeholder="https://…"
            value={url}
            onChange={v => setUrl(v)}
          />
          <HStack gap={2} wrap="wrap">
            <TextInput
              label="Hạng (1–5)"
              placeholder="1"
              value={rank}
              onChange={v => setRank(v)}
            />
            <TextInput
              label="Tiêu đề (nếu có)"
              value={title}
              onChange={v => setTitle(v)}
            />
          </HStack>
          <HStack gap={2}>
            <Button
              label={busy === 'add' ? 'Đang thêm…' : 'Thêm nguồn'}
              variant="primary"
              size="sm"
              isLoading={busy === 'add'}
              isDisabled={!url.trim() || !rank.trim()}
              clickAction={addSource}
            />
          </HStack>
        </VStack>
      )}
      {!mutable && (
        <Text type="supporting" color="secondary" display="block">
          Nguồn và phân tích chỉ sửa được ở bước Thu thập / Phân tích.
          Muốn đổi nguồn từ bước này, dùng “Mở lại phân tích” — các
          duyệt phía sau sẽ mất hiệu lực và được giữ trong lịch sử.
        </Text>
      )}
    </VStack>
  );
}
