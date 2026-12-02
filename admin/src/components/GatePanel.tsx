'use client';

import {useEffect, useMemo, useState} from 'react';
import {useRouter} from 'next/navigation';
import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Heading, Text} from '@astryxdesign/core/Text';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {ProgressBar} from '@astryxdesign/core/ProgressBar';
import {Selector} from '@astryxdesign/core/Selector';
import type {
  CheckAllReport,
  GateReport,
  Issue,
  QualityProfileSummary,
} from '@/lib/core/tools';
import {errorOf, postJson} from '@/lib/ui';
import {QualityAxes} from './QualityAxes';

/**
 * One headline score as a full-width bar. NO target mark is drawn:
 * the core's gate/check reports do not carry per-brand pass marks
 * (brand pass 85 / craft bar 70 live inside the core's gate rule
 * and are not returned per brand), so the UI must not invent one
 * (review H4 — the old hard-coded mark={85}/mark={70} showed
 * Mộc Brew's private thresholds for every brand). Pass/fail is
 * the gate Banner's job; these bars only show the scores.
 */
function ScoreBar({label, value}: {label: string; value: number}) {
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

function IssueGroups({
  brandViolations,
  factIssues,
}: {
  brandViolations: Issue[];
  factIssues: Issue[];
}) {
  const [open, setOpen] = useState<Set<string>>(new Set());
  const groups = useMemo(() => {
    const map = new Map<string, Array<{kind: string; issue: Issue}>>();
    for (const v of brandViolations) {
      const key = v.section_id ?? '(toàn bài)';
      map.set(key, [...(map.get(key) ?? []), {kind: 'brand', issue: v}]);
    }
    for (const v of factIssues) {
      const key = v.section_id ?? '(toàn bài)';
      map.set(key, [...(map.get(key) ?? []), {kind: 'fact', issue: v}]);
    }
    return [...map.entries()];
  }, [brandViolations, factIssues]);

  if (groups.length === 0) {
    return (
      <Text color="secondary" display="block">
        Không có vi phạm brand hay lỗi sự kiện nào.
      </Text>
    );
  }
  return (
    <VStack gap={2}>
      {groups.map(([section, entries]) => {
        const isOpen = open.has(section);
        return (
          <Card key={section} padding={3}>
            <VStack gap={2}>
              <HStack gap={2} vAlign="center">
                <Text weight="semibold">Mục {section}</Text>
                <Badge label={String(entries.length)} variant="error" />
                <Button
                  label={isOpen ? 'Thu gọn' : 'Chi tiết'}
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    setOpen(prev => {
                      const next = new Set(prev);
                      if (isOpen) next.delete(section);
                      else next.add(section);
                      return next;
                    })
                  }
                />
              </HStack>
              {!isOpen && (
                <HStack gap={1}>
                  {entries.slice(0, 6).map((e, i) => (
                    <Badge
                      key={i}
                      label={e.issue.type ?? e.kind}
                      variant={e.kind === 'fact' ? 'warning' : 'error'}
                    />
                  ))}
                  {entries.length > 6 && (
                    <Text type="supporting" color="secondary">
                      +{entries.length - 6} nữa
                    </Text>
                  )}
                </HStack>
              )}
              {isOpen &&
                entries.map((e, i) => (
                  <Text key={i} type="supporting" display="block">
                    <Badge
                      label={e.kind === 'fact' ? 'Sự kiện' : 'Brand'}
                      variant={e.kind === 'fact' ? 'warning' : 'error'}
                    />{' '}
                    {e.issue.detail ?? e.issue.message ??
                      JSON.stringify(e.issue)}
                  </Text>
                ))}
            </VStack>
          </Card>
        );
      })}
    </VStack>
  );
}

export function GatePanel({
  draftId,
  format = 'blog',
}: {
  draftId: string;
  format?: string;
}) {
  const router = useRouter();
  const [check, setCheck] = useState<CheckAllReport | null>(null);
  const [gate, setGate] = useState<GateReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [running, setRunning] = useState<'check' | 'gate' | null>(null);
  // Quality Profile choice for the NEXT run (Codex review 23 Nov:
  // custom profiles saved on the config page could never be picked
  // here). The core resolves the profile from the call argument —
  // final_gate/check_draft_all take `quality_profile` (a format
  // name → preset, or a saved custom id); no brief field carries
  // it, so the picker is per-page state, defaulting to OFF (the
  // legacy hard+craft verdict, unchanged behaviour).
  const [profileChoice, setProfileChoice] = useState('');
  const [customs, setCustoms] = useState<QualityProfileSummary[]>([]);
  useEffect(() => {
    let live = true;
    void (async () => {
      try {
        const res = await postJson('/api/quality-profile/list', {});
        if (!live || errorOf(res)) return;
        const list = (res as {profiles?: QualityProfileSummary[]})
          .profiles;
        if (Array.isArray(list)) {
          setCustoms(list.filter(p => !p.corrupt));
        }
      } catch {
        // The picker just stays preset-only; the gate still runs.
      }
    })();
    return () => {
      live = false;
    };
  }, []);
  const profileOptions = [
    {value: '', label: 'Không dùng lớp chất lượng (mặc định)'},
    {value: format, label: `Preset theo định dạng “${format}”`},
    ...customs.map(p => ({
      value: p.id,
      label: `Tùy chỉnh: ${p.id} (định dạng ${p.format})`,
    })),
  ];
  const chosenLabel =
    profileOptions.find(o => o.value === profileChoice)?.label ?? '';

  const runCheck = async () => {
    setError(null);
    setRunning('check');
    try {
      const result = await postJson('/api/drafts/check', {
        draftId,
        qualityProfile: profileChoice,
      });
      const err = errorOf(result);
      if (err) return setError(err);
      setGate(null);
      setCheck(result as unknown as CheckAllReport);
    } finally {
      setRunning(null);
    }
  };

  const runGate = async () => {
    setError(null);
    setRunning('gate');
    try {
      const result = await postJson('/api/drafts/gate', {
        draftId,
        qualityProfile: profileChoice,
      });
      const err = errorOf(result);
      if (err) return setError(err);
      setCheck(null);
      setGate(result as unknown as GateReport);
      router.refresh();
    } finally {
      setRunning(null);
    }
  };

  const quality = gate?.quality ?? check?.quality;
  const brandScore = gate?.brand_score ?? check?.brand.score;
  const craftScore = gate?.craft_score ?? check?.craft.score;
  const styleScore = gate?.style_match?.score ?? check?.style?.score;

  return (
    <VStack gap={3}>
      <HStack gap={2}>
        <Button
          label={running === 'check' ? 'Đang kiểm tra…' : 'Kiểm tra tổng hợp'}
          variant="secondary"
          isLoading={running === 'check'}
          isDisabled={running === 'gate'}
          clickAction={runCheck}
        />
        <Button
          label={running === 'gate' ? 'Đang chạy cổng…' : 'Chạy cổng cuối'}
          variant="primary"
          isLoading={running === 'gate'}
          isDisabled={running === 'check'}
          clickAction={runGate}
        />
      </HStack>
      <Text type="supporting" color="secondary" display="block">
        “Kiểm tra” chỉ xem, không ghi lại. “Cổng cuối” là phán quyết chính
        thức — được ghi vào lịch sử cổng của bản nháp.
      </Text>
      <VStack gap={1}>
        <Selector
          label="Hồ sơ chất lượng cho lần chạy tới"
          size="sm"
          value={profileChoice}
          options={profileOptions}
          onChange={v => setProfileChoice(v ?? '')}
        />
        <Text type="supporting" color="secondary" display="block">
          {profileChoice
            ? `Lần chạy cổng tiếp theo sẽ dùng: ${chosenLabel} — lớp chất lượng được bật cho lần chạy đó.`
            : 'Lần chạy cổng tiếp theo không dùng lớp chất lượng — chỉ cổng cứng (brand/fact/craft) như mặc định.'}
        </Text>
      </VStack>

      {error && <Banner status="error" title="Lỗi" description={error} />}

      {gate && (
        <Banner
          status={gate.passed ? 'success' : 'error'}
          title={
            gate.passed
              ? 'ĐẠT — bản nháp đã qua cổng'
              : 'CHƯA ĐẠT — cần viết lại các mục được đánh dấu'
          }
          description={gate.instruction}
        />
      )}

      {(check || gate) && (
        <VStack gap={3}>
          {/* Full-width stacked bars (review M3): the old HStack row
              squeezed the three bars to unequal widths, so a 100 and
              an 84 looked the same length. */}
          <VStack gap={2}>
            {brandScore !== undefined && (
              <ScoreBar label="Điểm brand" value={brandScore} />
            )}
            {craftScore !== undefined && (
              <ScoreBar label="Điểm craft" value={craftScore} />
            )}
            {styleScore !== undefined && styleScore !== null && (
              <ScoreBar label="Khớp văn phong" value={styleScore} />
            )}
          </VStack>

          {quality && (
            <VStack gap={2}>
              <Heading level={3}>Chất lượng 7 trục</Heading>
              <QualityAxes quality={quality} />
            </VStack>
          )}

          <VStack gap={2}>
            <Heading level={3}>Vấn đề theo mục</Heading>
            <IssueGroups
              brandViolations={
                gate?.brand_violations ?? check?.brand.violations ?? []
              }
              factIssues={gate?.fact_issues ?? check?.fact.issues ?? []}
            />
          </VStack>
        </VStack>
      )}
    </VStack>
  );
}
