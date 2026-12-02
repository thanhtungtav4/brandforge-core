'use client';

import {useState} from 'react';
import {useRouter} from 'next/navigation';
import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Divider} from '@astryxdesign/core/Divider';
import {Heading, Text} from '@astryxdesign/core/Text';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Selector} from '@astryxdesign/core/Selector';
import {TextInput} from '@astryxdesign/core/TextInput';
import type {SeoProfile, SeoSource} from '@/lib/core/tools';
import {errorOf, postJson} from '@/lib/ui';

const MUTABLE_STATES = ['collecting', 'analyzing'];

const KIND_OPTIONS = [
  {value: 'sourced', label: 'Có nguồn'},
  {value: 'inference', label: 'Suy luận'},
];

interface ClaimRow {
  text: string;
  kind: string;
  sourcesText: string;
}

/** Resolve one pasted source reference: an exact source id wins;
 * "#3" / "3" means the source observed at that rank (the original
 * at that rank first). Anything else passes through untouched so
 * the core's own error names it. */
function resolveSourceRef(token: string, sources: SeoSource[]): string {
  const t = token.trim();
  if (!t) return '';
  const byId = sources.find(s => s.source_id === t);
  if (byId) return byId.source_id;
  const m = t.match(/^#?(\d+)$/);
  if (m) {
    const rank = Number(m[1]);
    const original = sources.find(
      s => s.observed_rank === rank && !s.replaces_source_id,
    );
    if (original) return original.source_id;
    const any = sources.find(s => s.observed_rank === rank);
    if (any) return any.source_id;
  }
  return t;
}

function sourceLabel(source: SeoSource): string {
  return source.replaces_source_id
    ? `thay thế hạng ${source.observed_rank}`
    : `#${source.observed_rank}`;
}

/** Analysis claims with provenance. The admin has NO web access
 * and NO model: the analysis is produced by the AI in the main app
 * (which can read the sources) and pasted in here — this form IS
 * the manual entry path. Claims citing unread sources come back
 * flagged by the core and are shown flagged, never silently
 * treated as fully analysed. */
export function SeoAnalysisPanel({
  draftId,
  profile,
}: {
  draftId: string;
  profile: SeoProfile;
}) {
  const router = useRouter();
  const [rows, setRows] = useState<ClaimRow[]>([
    {text: '', kind: 'sourced', sourcesText: ''},
  ]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const mutable = MUTABLE_STATES.includes(profile.state);
  const analysis = profile.analysis;
  const byId = new Map(profile.sources.map(s => [s.source_id, s]));

  const setRow = (i: number, patch: Partial<ClaimRow>) =>
    setRows(rs => rs.map((r, j) => (j === i ? {...r, ...patch} : r)));

  const save = async () => {
    setError(null);
    setSaving(true);
    try {
      const claims = rows
        .filter(r => r.text.trim())
        .map(r => ({
          text: r.text.trim(),
          kind: r.kind,
          source_ids: r.sourcesText
            .split(',')
            .map(t => resolveSourceRef(t, profile.sources))
            .filter(Boolean),
        }));
      const res = await postJson('/api/seo/analysis', {draftId, claims});
      const err = errorOf(res);
      if (err) return setError(err);
      setRows([{text: '', kind: 'sourced', sourcesText: ''}]);
      router.refresh();
    } finally {
      setSaving(false);
    }
  };

  return (
    <VStack gap={3}>
      <Heading level={3}>Phân tích các nguồn</Heading>
      <Banner
        status="info"
        title="Phân tích do AI trong ứng dụng chính thực hiện"
        description="Trang quản trị này không có web và không có model — AI ở ứng dụng chính (nơi bạn chat) đọc từng nguồn, tổng hợp nhận định rồi dán vào đây. Nếu AI ở đó không đọc được web, trạng thái đọc phải ghi là lỗi/một phần, không suy đoán từ URL."
      />
      {!analysis ? (
        <Text color="secondary" display="block">
          Chưa có phân tích nào được lưu.
        </Text>
      ) : (
        <VStack gap={2}>
          <Text type="supporting" color="secondary" display="block">
            Phiên bản phân tích {analysis.version}
            {profile.analysis_history.length > 0 &&
              ` · ${profile.analysis_history.length} phiên bản cũ trong lịch sử`}
          </Text>
          {analysis.claims.map(claim => (
            <VStack key={claim.id} gap={1}>
              <HStack gap={2} vAlign="center" wrap="wrap">
                {claim.kind === 'sourced' ? (
                  <Badge label="Có nguồn" variant="info" />
                ) : (
                  <Badge label="Suy luận" variant="neutral" />
                )}
                {claim.flags.length > 0 && (
                  <Badge
                    label="Trích nguồn chưa đọc"
                    variant="error"
                  />
                )}
                {claim.source_ids.length > 0 && (
                  <Text type="supporting" color="secondary">
                    Nguồn:{' '}
                    {claim.source_ids
                      .map(id => {
                        const s = byId.get(id);
                        return s ? sourceLabel(s) : id;
                      })
                      .join(', ')}
                  </Text>
                )}
              </HStack>
              <Text display="block">{claim.text}</Text>
              {claim.flags.length > 0 && (
                <Text type="supporting" color="secondary" display="block">
                  Nhận định này trích nguồn chưa được đọc đủ nên không
                  được tính là đã phân tích đầy đủ ({claim.flags.join(', ')}).
                </Text>
              )}
            </VStack>
          ))}
        </VStack>
      )}
      {mutable && (
        <VStack gap={2}>
          <Divider />
          <Text weight="semibold" display="block">
            {analysis ? 'Lưu phân tích mới (thay phiên bản hiện tại)' : 'Dán phân tích'}
          </Text>
          {rows.map((row, i) => (
            <VStack key={i} gap={2}>
              {i > 0 && <Divider />}
              <TextInput
                label={`Nhận định ${i + 1}`}
                value={row.text}
                onChange={v => setRow(i, {text: v})}
              />
              <HStack gap={2} wrap="wrap" vAlign="end">
                <Selector
                  label="Loại nhận định"
                  options={KIND_OPTIONS}
                  value={row.kind}
                  onChange={v => setRow(i, {kind: v ?? 'sourced'})}
                />
                <TextInput
                  label="Nguồn (ví dụ: #1, #3 — hoặc id nguồn)"
                  value={row.sourcesText}
                  onChange={v => setRow(i, {sourcesText: v})}
                />
                {rows.length > 1 && (
                  <Button
                    label="Bỏ dòng"
                    variant="ghost"
                    size="sm"
                    onClick={() =>
                      setRows(rs => rs.filter((_, j) => j !== i))
                    }
                  />
                )}
              </HStack>
            </VStack>
          ))}
          <HStack gap={2}>
            <Button
              label="Thêm nhận định"
              variant="secondary"
              size="sm"
              onClick={() =>
                setRows(rs => [
                  ...rs,
                  {text: '', kind: 'sourced', sourcesText: ''},
                ])
              }
            />
            <Button
              label={saving ? 'Đang lưu…' : 'Lưu phân tích'}
              variant="primary"
              size="sm"
              isLoading={saving}
              isDisabled={!rows.some(r => r.text.trim())}
              clickAction={save}
            />
          </HStack>
          {error && (
            <Banner status="error" title="Lỗi" description={error} />
          )}
        </VStack>
      )}
    </VStack>
  );
}
