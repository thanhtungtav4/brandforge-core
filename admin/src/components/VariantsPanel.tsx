'use client';

import {useState} from 'react';
import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import {TextArea} from '@astryxdesign/core/TextArea';
import type {
  ScoredVariant,
  SectionVariantsResult,
} from '@/lib/core/tools';
import {errorOf, postJson} from '@/lib/ui';

/**
 * Best-of-N section variants (round 9): paste 2–5 candidates for
 * one section role and let the gate's own checkers rank them in
 * this draft's context BEFORE anything is saved. A variant with
 * a banned term or an unflagged fact issue is INELIGIBLE and
 * ranks last however fluent it is — hard criteria stay outside
 * the weighting. Axes that need the whole draft (seo, coherence)
 * are reported as not scored, never faked. Scoring changes no
 * state; picking a winner and saving it stays a writing action.
 */

const ROLES = [
  {id: 'headline', label: 'Tiêu đề'},
  {id: 'opening', label: 'Mở bài'},
  {id: 'cta', label: 'Kêu gọi (CTA)'},
  {id: 'closing', label: 'Kết bài'},
] as const;

function violationText(v: Record<string, unknown>): string {
  const type = typeof v.type === 'string' ? v.type : 'violation';
  const term = typeof v.term === 'string' ? `: ${v.term}` : '';
  const detail = typeof v.detail === 'string' ? ` — ${v.detail}` : '';
  return `${type}${term}${detail}`;
}

function scoreText(label: string, value: number | null): string {
  return `${label}: ${value == null ? 'không chấm' : value}`;
}

function VariantRow({variant}: {variant: ScoredVariant}) {
  return (
    <VStack gap={1}>
      <HStack gap={2} vAlign="center" wrap="wrap">
        <Badge
          label={`Hạng ${variant.rank}`}
          variant={variant.rank === 1 && variant.eligible ? 'success' : 'neutral'}
        />
        {variant.eligible ? (
          <Badge label="Đủ điều kiện" variant="success" />
        ) : (
          <Badge label="Không đủ điều kiện" variant="error" />
        )}
        <Text type="supporting" color="secondary">
          {scoreText('Tổng hợp', variant.scores.composite)} ·{' '}
          {scoreText('Brand', variant.scores.brand)} ·{' '}
          {scoreText('Craft', variant.scores.craft)} ·{' '}
          {scoreText('Văn phong', variant.scores.style)}
        </Text>
      </HStack>
      <Text display="block">{variant.text}</Text>
      {!variant.eligible && variant.hard_violations.length > 0 && (
        <Banner
          status="error"
          title="Lý do không đủ điều kiện"
          description={variant.hard_violations
            .map(v =>
              v.type === 'banned_term'
                ? `Từ cấm${v.term ? `: ${v.term}` : ''}`
                : violationText(v),
            )
            .join(' · ')}
        />
      )}
      {variant.fact_issues.length > 0 && (
        <Text type="supporting" color="secondary" display="block">
          Vấn đề sự thật:{' '}
          {variant.fact_issues.map(violationText).join(' · ')}
        </Text>
      )}
      {variant.flagged_claims.length > 0 && (
        <Text type="supporting" color="secondary" display="block">
          Claim đã gắn cờ [NEEDS SOURCE]: {variant.flagged_claims.length}
        </Text>
      )}
      {variant.notes.map((n, i) => (
        <Text key={i} type="supporting" color="secondary" display="block">
          {n}
        </Text>
      ))}
    </VStack>
  );
}

export function VariantsPanel({draftId}: {draftId: string}) {
  const [role, setRole] = useState<string>('opening');
  const [variants, setVariants] = useState<string[]>(['', '']);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SectionVariantsResult | null>(
    null,
  );

  const filled = variants.map(v => v.trim()).filter(Boolean);
  const canRun = filled.length >= 2 && filled.length <= 5;

  const run = async () => {
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const res = await postJson('/api/drafts/variants', {
        draftId,
        sectionRole: role,
        variants: filled,
      });
      const err = errorOf(res);
      if (err) setError(err);
      else setResult(res as unknown as SectionVariantsResult);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <VStack gap={3}>
      <Text type="supporting" color="secondary" display="block">
        Dán 2–5 phương án cho một vai trò — core chấm bằng chính
        các bộ kiểm tra của cổng, trong ngữ cảnh của bài này.
        Phương án dính từ cấm hoặc lỗi sự thật chưa gắn cờ sẽ bị
        loại và xếp cuối, dù điểm tổng hợp cao.
      </Text>
      <HStack gap={2} wrap="wrap">
        {ROLES.map(r => (
          <Button
            key={r.id}
            label={r.label}
            variant={role === r.id ? 'primary' : 'secondary'}
            size="sm"
            isDisabled={busy}
            onClick={() => setRole(r.id)}
          />
        ))}
      </HStack>
      {variants.map((v, i) => (
        <TextArea
          key={i}
          label={`Phương án ${i + 1}`}
          value={v}
          rows={3}
          onChange={next =>
            setVariants(list =>
              list.map((x, j) => (j === i ? next : x)),
            )
          }
        />
      ))}
      <HStack gap={2}>
        {variants.length < 5 && (
          <Button
            label="Thêm phương án"
            variant="secondary"
            size="sm"
            isDisabled={busy}
            onClick={() => setVariants(list => [...list, ''])}
          />
        )}
        {variants.length > 2 && (
          <Button
            label="Bớt phương án"
            variant="ghost"
            size="sm"
            isDisabled={busy}
            onClick={() => setVariants(list => list.slice(0, -1))}
          />
        )}
        <Button
          label={busy ? 'Đang chấm…' : 'Chấm các phương án'}
          variant="primary"
          size="sm"
          isLoading={busy}
          isDisabled={busy || !canRun}
          clickAction={() => void run()}
        />
      </HStack>
      {error && (
        <Banner status="error" title="Core báo lỗi" description={error} />
      )}
      {result && (
        <VStack gap={3}>
          {result.not_scored.length > 0 && (
            <Text type="supporting" color="secondary" display="block">
              Không chấm ở cấp phương án:{' '}
              {result.not_scored
                .map(n => `${n.axis} (${n.reason})`)
                .join(' · ')}
            </Text>
          )}
          {result.ranked.map(v => (
            <VariantRow key={v.index} variant={v} />
          ))}
        </VStack>
      )}
    </VStack>
  );
}
