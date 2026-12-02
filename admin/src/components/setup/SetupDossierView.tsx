import {Badge} from '@astryxdesign/core/Badge';
import {Heading, Text} from '@astryxdesign/core/Text';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Link} from '@astryxdesign/core/Link';
import type {SetupDossier} from '@/lib/core/tools';
import {
  FACT_FIELD_LABELS,
  SETUP_STATUS_LABELS,
  SETUP_STATUS_VARIANTS,
  SETUP_STEP_LABELS,
  displayValue,
  formatDateTime,
  truncateText,
} from '@/lib/labels';

/**
 * The setup dossier, rendered the same way right after a brand is
 * prepared (Brand mới page) and later from the brand's pack page —
 * step state comes from the core each time, so what shows here is
 * the live checklist, not a snapshot of the creation moment.
 * `compact` drops the proposal details (corpus/persona reasoning)
 * for the pack-page card; steps, preserved fields and the
 * needs-human checklist always show.
 */
export function SetupDossierView({
  dossier,
  compact = false,
}: {
  dossier: SetupDossier;
  compact?: boolean;
}) {
  const proposal = dossier.corpus_proposal;
  const candidates = dossier.persona_proposal?.candidates ?? [];
  return (
    <VStack gap={3}>
      <HStack gap={2} vAlign="center" wrap="wrap">
        <Badge label={dossier.site_url} variant="neutral" />
        {dossier.prepared_at && (
          <Text type="supporting" color="secondary">
            Dựng lúc {formatDateTime(dossier.prepared_at)} · đã chạy{' '}
            {dossier.runs} lần
          </Text>
        )}
      </HStack>

      <VStack gap={2}>
        {dossier.steps.map(step => (
          <HStack key={step.key} gap={2} vAlign="start">
            <Badge
              label={SETUP_STATUS_LABELS[step.status] ?? step.status}
              variant={SETUP_STATUS_VARIANTS[step.status] ?? 'neutral'}
            />
            <VStack gap={0}>
              <Text weight="semibold" display="block">
                {SETUP_STEP_LABELS[step.key] ?? step.key}
              </Text>
              <Text type="supporting" color="secondary" display="block">
                {step.detail}
              </Text>
            </VStack>
          </HStack>
        ))}
      </VStack>

      {dossier.preserved_fields.length > 0 && (
        <VStack gap={1}>
          <Text type="supporting" weight="semibold" display="block">
            Trường do bạn sửa được giữ nguyên khi dựng lại:
          </Text>
          <HStack gap={2} wrap="wrap">
            {dossier.preserved_fields.map((p, i) => (
              <Badge key={i} label={p.field} variant="info" />
            ))}
          </HStack>
        </VStack>
      )}

      {dossier.contradictions.length > 0 && (
        <VStack gap={1}>
          <Text weight="semibold" display="block">
            Mâu thuẫn trên chính website ({dossier.contradictions.length})
          </Text>
          {dossier.contradictions.map((c, i) => (
            <Text key={i} type="supporting" color="secondary" display="block">
              {FACT_FIELD_LABELS[c.field ?? ''] ?? c.field ?? '—'}:{' '}
              {(c.values ?? []).map(v => truncateText(displayValue(v), 60)).join(' ⇄ ')}
              {c.detail ? ` — ${c.detail}` : ''}
            </Text>
          ))}
        </VStack>
      )}

      {!compact && proposal && proposal.status !== undefined && (
        <VStack gap={1}>
          <Text weight="semibold" display="block">
            Đề xuất kho văn phong
          </Text>
          <Text type="supporting" color="secondary" display="block">
            {proposal.status === 'no_match'
              ? 'Chưa có kho nào trong hệ thống khớp thể loại của brand này.'
              : `Kho ${proposal.corpus_id ?? ''}${
                  proposal.confidence !== undefined
                    ? ` · độ khớp ${proposal.confidence}`
                    : ''
                } — chỉ là đề xuất, bạn xác nhận ở trang Kho văn phong.`}
          </Text>
          {candidates.length > 0 && (
            <Text type="supporting" color="secondary" display="block">
              Persona: {candidates.length} khung ứng viên —{' '}
              {candidates
                .map(c => c.name || c.archetype || '')
                .filter(Boolean)
                .join(' · ')}
            </Text>
          )}
        </VStack>
      )}

      {dossier.needs_human.length > 0 && (
        <VStack gap={1}>
          <Heading level={3}>
            Cần bạn quyết ({dossier.needs_human.length})
          </Heading>
          {dossier.needs_human.map((item, i) => (
            <HStack key={item.key} gap={2} vAlign="start">
              <Text weight="semibold">{i + 1}.</Text>
              <Text display="block">{item.detail}</Text>
            </HStack>
          ))}
        </VStack>
      )}

      {!compact && (
        <HStack gap={3} wrap="wrap">
          <Link href={`/brands/${dossier.brand_id}/pack`}>
            Tới gói nghiên cứu của brand
          </Link>
          <Link href="/corpora">Chọn kho văn phong</Link>
          <Link href="/">Về tổng quan</Link>
        </HStack>
      )}
    </VStack>
  );
}
