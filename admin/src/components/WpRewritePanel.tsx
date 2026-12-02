'use client';

import {useState} from 'react';
import {useRouter} from 'next/navigation';
import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Link} from '@astryxdesign/core/Link';
import {ProgressBar} from '@astryxdesign/core/ProgressBar';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import type {
  DraftOriginal,
  DraftSource,
  OriginalAudit,
  RewriteVerdictRecord,
} from '@/lib/core/tools';
import {errorOf, postJson} from '@/lib/ui';

const VERDICT_LABELS: Record<string, string> = {
  rewrite: 'Viết lại',
  audit_only: 'Chỉ audit',
  drop: 'Bỏ bài',
};

function AuditScore({label, value}: {label: string; value: number}) {
  return (
    <VStack gap={0.5}>
      <Text weight="semibold">{label}</Text>
      <ProgressBar
        label={label}
        isLabelHidden
        value={value}
        max={100}
        hasValueLabel
        formatValueLabel={v => `${Math.round(v)}`}
        variant="accent"
      />
    </VStack>
  );
}

/**
 * The WP rewrite panel for an IMPORTED draft (round 10): the
 * advisory audit of the original post, the owner's per-post
 * verdict, and the original-vs-current note. The audit judges
 * the OLD post (context for the verdict) — it lives outside
 * gate_history and blocks nothing. The original snapshot is
 * preserved verbatim in the core; a rewrite exports as a NEW
 * linked WordPress draft — the original post is never edited.
 *
 * Coverage honesty: the converter's coverage % is computed at
 * import time and returned by that call only — it is NOT stored
 * on the draft, so this panel cannot show it after the fact.
 * What IS stored is original.raw_blocks (content blocks the
 * converter could not route) — shown as the low-coverage
 * signal it is, never dressed up as the missing number.
 */
export function WpRewritePanel({
  draftId,
  source,
  original,
  audit,
  verdict,
}: {
  draftId: string;
  source: DraftSource;
  original: DraftOriginal | undefined;
  audit: OriginalAudit | null;
  verdict: RewriteVerdictRecord | null;
}) {
  const router = useRouter();
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const rawBlocks = original?.raw_blocks?.length ?? 0;

  const decide = async (v: 'rewrite' | 'audit_only' | 'drop') => {
    setBusy(v);
    setError(null);
    setNote(null);
    try {
      const res = await postJson('/api/wordpress/rewrite-verdict', {
        draftId,
        verdict: v,
        reason: reason.trim(),
      });
      const err = errorOf(res);
      if (err) return setError(err);
      setNote(`Đã ghi verdict: ${VERDICT_LABELS[v]}.`);
      router.refresh();
    } finally {
      setBusy(null);
    }
  };

  const reaudit = async () => {
    setBusy('audit');
    setError(null);
    setNote(null);
    try {
      const res = await postJson('/api/wordpress/audit', {draftId});
      const err = errorOf(res);
      if (err) return setError(err);
      setNote('Đã chạy lại audit trên bản gốc.');
      router.refresh();
    } finally {
      setBusy(null);
    }
  };

  return (
    <VStack gap={3}>
      <HStack gap={2} wrap="wrap" vAlign="center">
        <Badge label="Bài nhập từ WordPress" variant="info" />
        {source.wp_post_id && (
          <Badge label={`Bài gốc #${source.wp_post_id}`} variant="neutral" />
        )}
        {source.wp_status && (
          <Badge label={source.wp_status} variant="neutral" />
        )}
        {verdict ? (
          <Badge
            label={`Verdict: ${VERDICT_LABELS[verdict.verdict] ?? verdict.verdict}`}
            variant={verdict.verdict === 'rewrite' ? 'success' : 'warning'}
          />
        ) : (
          <Badge label="Chưa có verdict" variant="warning" />
        )}
      </HStack>
      {source.wp_url && (
        <Text type="supporting" color="secondary" display="block">
          <Link href={source.wp_url}>Mở bài gốc trên WordPress</Link>
          {source.imported_at &&
            ` · Nhập về ${new Date(source.imported_at).toLocaleString('vi-VN')}`}
        </Text>
      )}

      {audit ? (
        <VStack gap={2}>
          <Text weight="semibold" display="block">
            Audit bản gốc
            {audit.checked_at &&
              ` — ${new Date(audit.checked_at).toLocaleString('vi-VN')}`}
          </Text>
          <AuditScore label="Điểm brand (bản gốc)" value={audit.brand_score} />
          {audit.craft_score !== null && (
            <AuditScore label="Điểm craft (bản gốc)" value={audit.craft_score} />
          )}
          <HStack gap={2} wrap="wrap">
            <Badge
              label={`${audit.fact_issues.length} lỗi sự kiện`}
              variant={audit.fact_issues.length > 0 ? 'error' : 'success'}
            />
            <Badge
              label={`${audit.prohibited_claims.length} claim bị cấm`}
              variant={audit.prohibited_claims.length > 0 ? 'error' : 'success'}
            />
            <Badge
              label={`${audit.flagged_claims.length} claim gắn cờ`}
              variant={audit.flagged_claims.length > 0 ? 'warning' : 'neutral'}
            />
            {rawBlocks > 0 && (
              <Badge
                label={`${rawBlocks} khối gốc không chuyển được`}
                variant="warning"
              />
            )}
          </HStack>
          {audit.fact_issues.slice(0, 8).map((issue, i) => (
            <Text key={i} type="supporting" display="block">
              <Badge
                label={issue.type ?? 'vấn đề'}
                variant={
                  issue.type === 'prohibited_claim' ? 'error' : 'warning'
                }
              />{' '}
              {issue.detail ?? issue.message ?? JSON.stringify(issue)}
            </Text>
          ))}
          {rawBlocks > 0 && (
            <Text type="supporting" color="secondary" display="block">
              Một phần nội dung gốc nằm ở khối mà bộ chuyển đổi không
              xử lý được — tín hiệu độ phủ thấp đã lưu; tỉ lệ % độ phủ
              chỉ có trong báo cáo lúc nhập, core không lưu lại trên
              bản nháp.
            </Text>
          )}
          <Text type="supporting" color="secondary" display="block">
            Audit chỉ là ngữ cảnh cho verdict — không nằm trong lịch
            sử cổng và không chặn gì.
          </Text>
        </VStack>
      ) : (
        <Text color="secondary" display="block">
          Chưa có audit cho bản gốc.
        </Text>
      )}

      <VStack gap={2}>
        <Text weight="semibold" display="block">
          Verdict của bạn cho bài này
        </Text>
        {verdict?.decided_at && (
          <Text type="supporting" color="secondary" display="block">
            Đã quyết{' '}
            {new Date(verdict.decided_at).toLocaleString('vi-VN')}
            {verdict.reason && ` — lý do: ${verdict.reason}`}
          </Text>
        )}
        <TextInput
          label="Lý do (tùy chọn)"
          value={reason}
          onChange={v => setReason(v)}
        />
        {error && <Banner status="error" title="Lỗi" description={error} />}
        {note && <Banner status="success" title={note} />}
        <HStack gap={2} wrap="wrap">
          <Button
            label="Viết lại"
            variant="primary"
            size="sm"
            isLoading={busy === 'rewrite'}
            isDisabled={busy !== null}
            clickAction={() => decide('rewrite')}
          />
          <Button
            label="Chỉ audit"
            variant="secondary"
            size="sm"
            isLoading={busy === 'audit_only'}
            isDisabled={busy !== null}
            clickAction={() => decide('audit_only')}
          />
          <Button
            label="Bỏ bài"
            variant="secondary"
            size="sm"
            isLoading={busy === 'drop'}
            isDisabled={busy !== null}
            clickAction={() => decide('drop')}
          />
          <Button
            label={busy === 'audit' ? 'Đang audit…' : 'Chạy lại audit'}
            variant="ghost"
            size="sm"
            isLoading={busy === 'audit'}
            isDisabled={busy !== null}
            clickAction={reaudit}
          />
        </HStack>
        <Text type="supporting" color="secondary" display="block">
          “Viết lại” đưa bài vào luồng viết thường và mở đường xuất —
          bản xuất là một bản nháp WordPress MỚI có liên kết về bài
          gốc. “Bỏ bài” chỉ ghi lại quyết định; xóa bài trên
          WordPress là tay bạn, không phải của hệ thống.
        </Text>
      </VStack>

      <VStack gap={1}>
        <Text weight="semibold" display="block">
          Bản gốc được giữ nguyên
        </Text>
        <Text type="supporting" color="secondary" display="block">
          Tiêu đề gốc: {original?.title ?? '—'}
          {original?.slug && ` · slug: ${original.slug}`}
        </Text>
        {original?.excerpt && (
          <Text type="supporting" color="secondary" display="block">
            Tóm tắt gốc: {original.excerpt.slice(0, 280)}
            {original.excerpt.length > 280 && '…'}
          </Text>
        )}
        <Text type="supporting" color="secondary" display="block">
          Nội dung gốc được lưu nguyên văn trong core và không có
          đường nào sửa nó — phần bạn đang soạn là bản chuyển đổi để
          viết lại.
        </Text>
      </VStack>
    </VStack>
  );
}
