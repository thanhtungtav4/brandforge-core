'use client';

import {useState} from 'react';
import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Heading, Text} from '@astryxdesign/core/Text';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {ProgressBar} from '@astryxdesign/core/ProgressBar';
import type {
  BrandCheckResult,
  CraftCheckResult,
  FactCheckResult,
  Issue,
  QualityScoreResult,
  SeoCheckResult,
} from '@/lib/core/tools';
import {errorOf, postJson} from '@/lib/ui';
import {QualityAxes} from '../QualityAxes';

type Checker = 'fact' | 'brand' | 'craft' | 'seo' | 'quality';

const CHECKERS: Array<{id: Checker; label: string}> = [
  {id: 'fact', label: 'Sự kiện'},
  {id: 'brand', label: 'Brand'},
  {id: 'craft', label: 'Craft'},
  {id: 'seo', label: 'SEO'},
  {id: 'quality', label: 'Chất lượng 7 trục'},
];

type Results = {
  fact?: FactCheckResult;
  brand?: BrandCheckResult;
  craft?: CraftCheckResult;
  seo?: SeoCheckResult;
  quality?: QualityScoreResult;
};

/** A 0–100 score as a bar — same idiom as the gate panel's bars.
 * No target mark: per-brand pass marks live in the core's gate
 * rule and are not returned per checker. */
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

function IssueList({issues}: {issues: Issue[]}) {
  if (issues.length === 0) {
    return (
      <Text color="secondary" display="block">
        Không có vấn đề nào.
      </Text>
    );
  }
  return (
    <VStack gap={1}>
      {issues.map((issue, i) => (
        <Text key={i} type="supporting" display="block">
          <Badge
            label={issue.type ?? 'vấn đề'}
            variant="warning"
          />{' '}
          {issue.detail ?? issue.message ?? JSON.stringify(issue)}
          {issue.section_id && ` (mục ${issue.section_id})`}
        </Text>
      ))}
    </VStack>
  );
}

/**
 * One checker layer at a time (round 10): the individual
 * fact / brand / craft / seo / quality tools behind compact
 * buttons, next to the combined check + final gate. Each run
 * shows ONLY that layer's own report, in the gate panel's
 * visual idiom — checking records nothing; the gate remains
 * the only verdict.
 */
export function SingleChecks({draftId}: {draftId: string}) {
  const [results, setResults] = useState<Results>({});
  const [active, setActive] = useState<Checker | null>(null);
  const [running, setRunning] = useState<Checker | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = async (checker: Checker) => {
    setError(null);
    setRunning(checker);
    try {
      const res = await postJson('/api/drafts/check-one', {
        draftId,
        checker,
      });
      const err = errorOf(res);
      if (err) return setError(err);
      setResults(prev => ({...prev, [checker]: res}));
      setActive(checker);
    } finally {
      setRunning(null);
    }
  };

  return (
    <VStack gap={3}>
      <HStack gap={2} wrap="wrap">
        {CHECKERS.map(c => (
          <Button
            key={c.id}
            label={running === c.id ? 'Đang chạy…' : c.label}
            variant={active === c.id ? 'primary' : 'secondary'}
            size="sm"
            isLoading={running === c.id}
            isDisabled={running !== null && running !== c.id}
            clickAction={() => run(c.id)}
          />
        ))}
      </HStack>
      <Text type="supporting" color="secondary" display="block">
        Kiểm tra từng lớp chỉ xem kết quả của lớp đó — không ghi
        lịch sử, không đổi phán quyết của cổng.
      </Text>
      {error && <Banner status="error" title="Lỗi" description={error} />}

      {active === 'fact' && results.fact && (
        <VStack gap={2}>
          <Banner
            status={results.fact.ok ? 'success' : 'error'}
            title={
              results.fact.ok
                ? 'Sự kiện sạch — mọi con số khớp dữ kiện của brand'
                : `${results.fact.issues.length} lỗi sự kiện`
            }
            description={
              results.fact.flagged_claims.length > 0
                ? `${results.fact.flagged_claims.length} claim gắn cờ [NEEDS SOURCE] — không chặn, nhưng phải có nguồn trước khi đăng.`
                : undefined
            }
          />
          <IssueList issues={results.fact.issues} />
        </VStack>
      )}

      {active === 'brand' && results.brand && (
        <VStack gap={2}>
          <ScoreBar label="Điểm brand" value={results.brand.score} />
          {results.brand.banned_found.length > 0 && (
            <Banner
              status="error"
              title={`Từ bị cấm xuất hiện: ${results.brand.banned_found.join(', ')}`}
            />
          )}
          <IssueList issues={results.brand.violations} />
        </VStack>
      )}

      {active === 'craft' && results.craft && (
        <VStack gap={2}>
          <ScoreBar label="Điểm craft" value={results.craft.score} />
          <IssueList issues={results.craft.violations} />
        </VStack>
      )}

      {active === 'seo' && results.seo && (
        <VStack gap={2}>
          <HStack gap={2} wrap="wrap">
            <Badge
              label={
                results.seo.keyword_in_title
                  ? 'Từ khóa có trong tiêu đề'
                  : 'Từ khóa KHÔNG có trong tiêu đề'
              }
              variant={results.seo.keyword_in_title ? 'success' : 'error'}
            />
            <Badge
              label={
                results.seo.headings_ok
                  ? 'Heading đầy đủ'
                  : 'Có heading trống/thiếu'
              }
              variant={results.seo.headings_ok ? 'success' : 'error'}
            />
            <Badge
              label={`Meta ${results.seo.meta_length}/160 ký tự`}
              variant={results.seo.meta_ok ? 'success' : 'error'}
            />
          </HStack>
          <Text type="supporting" display="block">
            Tiêu đề: {results.seo.title || '—'}
          </Text>
          <Text type="supporting" color="secondary" display="block">
            Meta (từ đoạn mở đầu): {results.seo.meta_description || '—'}
          </Text>
        </VStack>
      )}

      {active === 'quality' && results.quality && (
        <VStack gap={2}>
          <Heading level={3}>Chất lượng 7 trục</Heading>
          <QualityAxes quality={results.quality} />
          {results.quality.depth_context && (
            <Text type="supporting" color="secondary" display="block">
              Ngữ cảnh chấm trục chiều sâu:{' '}
              {results.quality.depth_context === 'research_pack'
                ? 'có tư liệu từ gói nghiên cứu đã duyệt'
                : results.quality.depth_context === 'brand_facts_only'
                  ? 'chỉ dữ kiện của brand'
                  : 'không có tư liệu'}
              .
            </Text>
          )}
        </VStack>
      )}
    </VStack>
  );
}
