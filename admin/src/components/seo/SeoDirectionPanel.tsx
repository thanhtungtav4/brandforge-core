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
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import type {SeoDirection, SeoProfile} from '@/lib/core/tools';
import {
  SEO_DIRECTION_STATUS_LABELS,
  formatDateTime,
  truncateText,
} from '@/lib/labels';
import {errorOf, postJson} from '@/lib/ui';

function DirectionRecord({
  direction,
  muted,
}: {
  direction: SeoDirection;
  muted?: boolean;
}) {
  return (
    <VStack gap={1}>
      <HStack gap={2} vAlign="center" wrap="wrap">
        <Text weight="semibold" display="block">
          Ý định chính: {direction.primary_intent}
        </Text>
        <Badge
          label={
            SEO_DIRECTION_STATUS_LABELS[direction.status] ??
            direction.status
          }
          variant={
            direction.status === 'approved'
              ? 'success'
              : direction.status === 'proposed'
                ? 'warning'
                : direction.status === 'invalidated'
                  ? 'error'
                  : 'neutral'
          }
        />
      </HStack>
      {direction.secondary_intents.length > 0 && (
        <Text
          type="supporting"
          color={muted ? 'secondary' : undefined}
          display="block">
          Ý định phụ: {direction.secondary_intents.join(' · ')}
        </Text>
      )}
      <Text type="supporting" color="secondary" display="block">
        Đề xuất lúc {formatDateTime(direction.proposed_at)} · dựa trên
        phân tích v{direction.analysis_version ?? '—'}
        {direction.rationale_claim_ids.length > 0 &&
          ` · ${direction.rationale_claim_ids.length} nhận định làm căn cứ`}
      </Text>
      {direction.decision && (
        <Text type="supporting" display="block">
          Quyết định của bạn:{' '}
          {direction.decision.decision === 'approved'
            ? 'DUYỆT'
            : 'TỪ CHỐI'}
          {direction.decision.note && ` — ${direction.decision.note}`} (
          {formatDateTime(direction.decision.decided_at)})
        </Text>
      )}
      {direction.status === 'invalidated' &&
        direction.invalidation_reason && (
          <Text type="supporting" color="secondary" display="block">
            Mất hiệu lực khi mở lại phân tích:{' '}
            {direction.invalidation_reason}
          </Text>
        )}
    </VStack>
  );
}

/** Direction proposal + the USER's decision. The proposal names
 * ONE primary intent; when the top 5 serve competing intents the
 * choice is the user's, recorded with its note — per-item, never
 * bulk, and the core never approves its own proposal. */
export function SeoDirectionPanel({
  draftId,
  profile,
}: {
  draftId: string;
  profile: SeoProfile;
}) {
  const router = useRouter();
  const [primaryIntent, setPrimaryIntent] = useState('');
  const [secondaryText, setSecondaryText] = useState('');
  const [claimIds, setClaimIds] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<
    'propose' | 'approved' | 'rejected' | null
  >(null);

  const direction = profile.direction;
  const canPropose =
    profile.state === 'analyzing' || profile.state === 'direction_review';
  const awaitingDecision =
    profile.state === 'direction_review' &&
    direction?.status === 'proposed';
  const claims = profile.analysis?.claims ?? [];

  const propose = async () => {
    setError(null);
    setBusy('propose');
    try {
      const res = await postJson('/api/seo/direction', {
        draftId,
        primaryIntent: primaryIntent.trim(),
        secondaryIntents: secondaryText
          .split('\n')
          .map(s => s.trim())
          .filter(Boolean),
        rationaleClaimIds: claimIds,
      });
      const err = errorOf(res);
      if (err) return setError(err);
      setPrimaryIntent('');
      setSecondaryText('');
      setClaimIds([]);
      router.refresh();
    } finally {
      setBusy(null);
    }
  };

  const decide = async (decision: 'approved' | 'rejected') => {
    setError(null);
    setBusy(decision);
    try {
      const res = await postJson('/api/seo/direction/decision', {
        draftId,
        decision,
        note: note.trim(),
      });
      const err = errorOf(res);
      if (err) return setError(err);
      setNote('');
      router.refresh();
    } finally {
      setBusy(null);
    }
  };

  return (
    <VStack gap={3}>
      <Heading level={3}>Hướng bài</Heading>
      {direction ? (
        <DirectionRecord direction={direction} />
      ) : (
        <Text color="secondary" display="block">
          Chưa có hướng nào đang hiệu lực.
        </Text>
      )}
      {error && <Banner status="error" title="Lỗi" description={error} />}
      {awaitingDecision && (
        <VStack gap={2}>
          <Divider />
          <Text weight="semibold" display="block">
            Quyết định của bạn
          </Text>
          <Text type="supporting" color="secondary" display="block">
            Nếu 5 kết quả phục vụ nhiều ý định khác nhau, chọn MỘT ý
            định chính ở đây — duyệt hướng này là chốt ý định đó.
          </Text>
          <TextInput
            label="Ghi chú quyết định (nếu có)"
            value={note}
            onChange={v => setNote(v)}
          />
          <HStack gap={2}>
            <Button
              label={busy === 'approved' ? 'Đang ghi…' : 'Duyệt hướng này'}
              variant="primary"
              size="sm"
              isLoading={busy === 'approved'}
              clickAction={() => decide('approved')}
            />
            <Button
              label={busy === 'rejected' ? 'Đang ghi…' : 'Từ chối, đề xuất lại'}
              variant="secondary"
              size="sm"
              isLoading={busy === 'rejected'}
              clickAction={() => decide('rejected')}
            />
          </HStack>
        </VStack>
      )}
      {canPropose && !awaitingDecision && (
        <VStack gap={2}>
          <Divider />
          <Text weight="semibold" display="block">
            {direction ? 'Đề xuất hướng khác' : 'Đề xuất hướng bài'}
          </Text>
          <TextInput
            label="Ý định chính (chỉ một)"
            value={primaryIntent}
            onChange={v => setPrimaryIntent(v)}
          />
          <TextArea
            label="Ý định phụ (mỗi dòng một ý, nếu có)"
            value={secondaryText}
            rows={2}
            onChange={v => setSecondaryText(v)}
          />
          {claims.length > 0 && (
            <VStack gap={1}>
              <Text type="supporting" color="secondary" display="block">
                Nhận định làm căn cứ:
              </Text>
              {claims.map(claim => (
                <CheckboxInput
                  key={claim.id}
                  label={truncateText(claim.text, 110)}
                  value={claimIds.includes(claim.id)}
                  onChange={checked =>
                    setClaimIds(ids =>
                      checked
                        ? [...ids, claim.id]
                        : ids.filter(id => id !== claim.id),
                    )
                  }
                />
              ))}
            </VStack>
          )}
          <HStack gap={2}>
            <Button
              label={busy === 'propose' ? 'Đang lưu…' : 'Lưu đề xuất hướng'}
              variant="primary"
              size="sm"
              isLoading={busy === 'propose'}
              isDisabled={!primaryIntent.trim()}
              clickAction={propose}
            />
          </HStack>
        </VStack>
      )}
      {profile.direction_history.length > 0 && (
        <VStack gap={2}>
          <Divider />
          <Text type="supporting" color="secondary" display="block">
            Lịch sử hướng (đã thay thế / từ chối / mất hiệu lực — chỉ để
            xem lại):
          </Text>
          {profile.direction_history.map((d, i) => (
            <DirectionRecord key={i} direction={d} muted />
          ))}
        </VStack>
      )}
    </VStack>
  );
}
