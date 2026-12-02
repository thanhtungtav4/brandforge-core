'use client';

import {useState} from 'react';
import {useRouter} from 'next/navigation';
import {AlertDialog} from '@astryxdesign/core/AlertDialog';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Collapsible} from '@astryxdesign/core/Collapsible';
import {Divider} from '@astryxdesign/core/Divider';
import {Text} from '@astryxdesign/core/Text';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Step, Stepper} from '@astryxdesign/core/Stepper';
import {TextInput} from '@astryxdesign/core/TextInput';
import type {SeoProfile, SeoReadiness} from '@/lib/core/tools';
import {SEO_STEPS, formatDateTime} from '@/lib/labels';
import {errorOf, postJson} from '@/lib/ui';
import {ConfirmDeleteButton} from '@/components/ConfirmDeleteButton';
import {SeoAnalysisPanel} from './SeoAnalysisPanel';
import {SeoCreateForm} from './SeoCreateForm';
import {SeoDirectionPanel} from './SeoDirectionPanel';
import {SeoOutlinePanel} from './SeoOutlinePanel';
import {SeoReviewPanel} from './SeoReviewPanel';
import {SeoSourcesPanel} from './SeoSourcesPanel';

const REOPENABLE_STATES = [
  'direction_review',
  'outline_review',
  'writing',
  'reviewing',
];

export interface SeoLoadError {
  kind: 'connection' | 'tool';
  message: string;
}

/**
 * The per-draft SEO workspace: a state stepper over the core's
 * workflow, then the panels for each stage. Three distinct load
 * outcomes are kept apart (spec A10): no profile yet (create
 * form), a core/tool error (shown verbatim), and a connection
 * failure (the core is unreachable — never rendered as "empty").
 */
export function SeoWorkspace({
  draftId,
  profile,
  loadError,
  readiness,
  readinessError,
  initialKeyword,
  activeAnchor,
  draftContentSha,
}: {
  draftId: string;
  profile: SeoProfile | null;
  loadError: SeoLoadError | null;
  readiness: SeoReadiness | null;
  readinessError: string | null;
  initialKeyword?: string;
  activeAnchor?: string;
  draftContentSha?: string;
}) {
  const router = useRouter();
  const [reopenReason, setReopenReason] = useState('');
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [reopening, setReopening] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (loadError) {
    return (
      <Banner
        status="error"
        title={
          loadError.kind === 'connection'
            ? 'Không kết nối được brandforge-core'
            : 'Core báo lỗi khi đọc hồ sơ SEO'
        }
        description={`${loadError.message} — đây là lỗi, không phải hồ sơ trống.`}
      />
    );
  }

  if (!profile) {
    return <SeoCreateForm draftId={draftId} initialKeyword={initialKeyword} />;
  }

  const activeStep = Math.max(
    0,
    SEO_STEPS.findIndex(s => s.states.includes(profile.state)),
  );
  const canReopen = REOPENABLE_STATES.includes(profile.state);
  const ctx = profile.search_context;
  const stages = [
    {id: 'seo-sources', label: 'Nguồn nghiên cứu', content: <SeoSourcesPanel draftId={draftId} profile={profile} />},
    {id: 'seo-analysis', label: 'Phân tích nguồn', content: <SeoAnalysisPanel draftId={draftId} profile={profile} />},
    {id: 'seo-direction', label: 'Hướng bài', content: <SeoDirectionPanel draftId={draftId} profile={profile} />},
    {id: 'seo-outline', label: 'Dàn ý SEO', content: <SeoOutlinePanel draftId={draftId} profile={profile} />},
    {id: 'seo-review', label: 'Review bài cuối', content: (
      <SeoReviewPanel
        key={`${draftContentSha ?? ''}:${profile.outlines.find(outline => outline.status === 'approved')?.version ?? ''}:${profile.review_status.review_id ?? ''}`}
        draftId={draftId}
        profile={profile}
        readiness={readiness}
        readinessError={readinessError}
        expectedContentSha={draftContentSha}
      />
    )},
  ];

  const doReopen = async () => {
    setError(null);
    setReopening(true);
    try {
      const res = await postJson('/api/seo/reopen', {
        draftId,
        reason: reopenReason.trim(),
      });
      const err = errorOf(res);
      if (err) {
        setConfirmOpen(false);
        return setError(err);
      }
      setConfirmOpen(false);
      setReopenReason('');
      router.refresh();
    } finally {
      setReopening(false);
    }
  };

  return (
    <VStack gap={4}>
      <Stepper activeStep={activeStep} label="Tiến trình SEO">
        {SEO_STEPS.map((step, i) => (
          <Step
            key={step.label}
            step={i}
            label={step.label}
            status={
              profile.state === 'exported' && i === SEO_STEPS.length - 1
                ? 'success'
                : undefined
            }
          />
        ))}
      </Stepper>
      <Text type="supporting" color="secondary" display="block">
        Từ khóa: <Text weight="semibold">{profile.keyword}</Text> ·
        Tìm trên {ctx.device} tại {ctx.location} ({ctx.market},{' '}
        {ctx.language}) · {formatDateTime(ctx.searched_at)}
      </Text>

      {stages.map(stage => (
        <VStack as="section" key={stage.id} id={stage.id} gap={2}>
          <Divider />
          {!activeAnchor || activeAnchor === stage.id
            ? stage.content
            : <Collapsible trigger={stage.label} defaultIsOpen={false}>{stage.content}</Collapsible>}
        </VStack>
      ))}

      {profile.reopen_log.length > 0 && (
        <VStack gap={1}>
          <Divider />
          <Text type="supporting" color="secondary" display="block">
            Lịch sử mở lại phân tích:
          </Text>
          {profile.reopen_log.map((entry, i) => (
            <Text key={i} type="supporting" color="secondary" display="block">
              • {formatDateTime(entry.at)} — từ bước {entry.from_state}:{' '}
              {entry.reason}
              {entry.invalidated_outlines.length > 0 &&
                ` · outline v${entry.invalidated_outlines.join(', v')} mất hiệu lực`}
              {entry.direction_invalidated && ' · hướng mất hiệu lực'}
              {entry.invalidated_reviews.length > 0 &&
                ` · ${entry.invalidated_reviews.length} review mất hiệu lực`}
            </Text>
          ))}
        </VStack>
      )}

      <VStack gap={2}>
        <Divider />
        <Text weight="semibold" display="block">
          Xóa hồ sơ SEO
        </Text>
        <Text type="supporting" color="secondary" display="block">
          Xóa toàn bộ hồ sơ nghiên cứu 5 nguồn của bản nháp này
          (nguồn, phân tích, hướng, outline, review). Bản nháp bài
          viết KHÔNG bị xóa. Hồ sơ đã ở trạng thái “exported” là hồ
          sơ lịch sử của bài đã giao — core sẽ từ chối xóa.
        </Text>
        <ConfirmDeleteButton
          label="Xóa hồ sơ SEO"
          title="Xóa hồ sơ SEO của bản nháp này?"
          description={
            `Toàn bộ nghiên cứu cho từ khóa “${profile.keyword}” sẽ mất vĩnh viễn. ` +
            'Bản nháp bài viết vẫn giữ nguyên. Muốn nghiên cứu lại phải ghi lại ' +
            '5 nguồn từ đầu.'
          }
          path="/api/seo/delete"
          body={{draftId}}
        />
      </VStack>

      {canReopen && (
        <VStack gap={2}>
          <Divider />
          <Text weight="semibold" display="block">
            Mở lại phân tích
          </Text>
          <Text type="supporting" color="secondary" display="block">
            Cần đổi nguồn hoặc phân tích từ bước này? Mở lại sẽ đưa hồ
            sơ về bước Phân tích: hướng, outline đang hiệu lực và
            review sẽ MẤT hiệu lực (vẫn giữ trong lịch sử) để duyệt
            lại từ đầu.
          </Text>
          {error && (
            <Banner status="error" title="Lỗi" description={error} />
          )}
          <HStack gap={2} vAlign="end" wrap="wrap">
            <TextInput
              label="Lý do mở lại (bắt buộc)"
              value={reopenReason}
              onChange={v => setReopenReason(v)}
            />
            <Button
              label="Mở lại phân tích…"
              variant="destructive"
              size="sm"
              isDisabled={!reopenReason.trim()}
              onClick={() => setConfirmOpen(true)}
            />
          </HStack>
          <AlertDialog
            isOpen={confirmOpen}
            onOpenChange={v => setConfirmOpen(v)}
            title="Mở lại phân tích?"
            description="Hướng đã duyệt, outline đang hiệu lực và review (nếu có) sẽ mất hiệu lực và phải làm lại. Các bản ghi cũ vẫn giữ trong lịch sử — không gì bị xóa."
            actionLabel="Mở lại phân tích"
            cancelLabel="Giữ nguyên"
            isActionLoading={reopening}
            onAction={doReopen}
          />
        </VStack>
      )}
    </VStack>
  );
}
