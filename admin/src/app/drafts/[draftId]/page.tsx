import {Badge} from '@astryxdesign/core/Badge';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading, Text} from '@astryxdesign/core/Text';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Link} from '@astryxdesign/core/Link';
import {DeleteDraftButton} from '@/components/DeleteDraftButton';
import {SectionEditor} from '@/components/drafts/SectionEditor';
import {DraftGeoPanel} from '@/components/drafts/DraftGeoPanel';
import {SingleChecks} from '@/components/drafts/SingleChecks';
import {DraftImagesPanel} from '@/components/images/DraftImagesPanel';
import {GatePanel} from '@/components/GatePanel';
import {GateHistoryTable} from '@/components/GateHistoryTable';
import {WpRewritePanel} from '@/components/WpRewritePanel';
import {
  SeoWorkspace,
  type SeoLoadError,
} from '@/components/seo/SeoWorkspace';
import {TasteVerdictPanel} from '@/components/TasteVerdictPanel';
import {VariantsPanel} from '@/components/VariantsPanel';
import {WpExportPanel} from '@/components/WpExportPanel';
import {WpSyncPanel} from '@/components/WpSyncPanel';
import {getBrandDisplayName} from '@/lib/core/brands';
import {
  getDraft,
  getDraftWorkflow,
  getImageManifest,
  getSeoExportReadiness,
  getSeoProfile,
  getTasteStatus,
  getWordpressTarget,
  isCoreError,
  type SeoProfile,
  type SeoReadiness,
} from '@/lib/core/tools';
import {displaySrcForRef} from '@/lib/images';
import {DRAFT_WORKFLOW_STEPS} from '@/lib/draftWorkflow';
import {DRAFT_STATUS_LABELS, DRAFT_STATUS_VARIANTS} from '@/lib/labels';


export const dynamic = 'force-dynamic';

export default async function DraftDetailPage({
  params,
}: {
  params: Promise<{draftId: string}>;
}) {
  const {draftId} = await params;
  const draftRes = await getDraft(draftId);
  if (isCoreError(draftRes)) {
    return (
      <EmptyState
        title="Không mở được bản nháp"
        description={draftRes.error}
      />
    );
  }
  const draft = draftRes;
  const brandId = draft.brief.brand_id ?? '';
  const [tasteRes, targetRes, brandName, manifestRes, workflowRes] = await Promise.all([
    brandId ? getTasteStatus(brandId) : Promise.resolve(null),
    brandId ? getWordpressTarget(brandId) : Promise.resolve(null),
    brandId ? getBrandDisplayName(brandId) : Promise.resolve(''),
    getImageManifest(draftId),
    getDraftWorkflow(draftId).catch(() => null),
  ]);
  const taste = tasteRes && !isCoreError(tasteRes) ? tasteRes : null;
  const target = targetRes && !isCoreError(targetRes) ? targetRes : null;
  const workflow = workflowRes && !isCoreError(workflowRes) ? workflowRes : null;
  const nextStep = workflow ? DRAFT_WORKFLOW_STEPS[workflow.step] : undefined;

  // SEO five-source workspace data. Three outcomes stay distinct
  // (spec A10): no profile yet (the core's "not found" error — the
  // empty state), a tool error (verbatim), and a transport failure
  // (connection error, never rendered as empty). Readiness is only
  // defined for drafts WITH a profile.
  let seoProfile: SeoProfile | null = null;
  let seoLoadError: SeoLoadError | null = null;
  try {
    const seoRes = await getSeoProfile(draftId);
    if (isCoreError(seoRes)) {
      if (!seoRes.error.startsWith('seo profile not found')) {
        seoLoadError = {kind: 'tool', message: seoRes.error};
      }
    } else {
      seoProfile = seoRes;
    }
  } catch (err) {
    seoLoadError = {
      kind: 'connection',
      message: err instanceof Error ? err.message : String(err),
    };
  }
  let seoReadiness: SeoReadiness | null = null;
  let seoReadinessError: string | null = null;
  if (seoProfile) {
    try {
      const readyRes = await getSeoExportReadiness(draftId);
      if (isCoreError(readyRes)) seoReadinessError = readyRes.error;
      else seoReadiness = readyRes;
    } catch (err) {
      seoReadinessError =
        err instanceof Error ? err.message : String(err);
    }
  }
  const imagePlan = draft.images?.plan ?? [];
  const imageEntries = draft.images?.images ?? {};
  const thumbSrcs: Record<string, string | null> = {};
  for (const item of imagePlan) {
    const entry = imageEntries[item.id];
    thumbSrcs[item.id] = entry?.ref ? displaySrcForRef(entry.ref) : null;
  }

  return (
    <VStack gap={4}>
      <VStack gap={2}>
        <HStack gap={2} vAlign="center" wrap="wrap">
          <Heading level={1}>
            {draft.brief.title ?? draft.brief.topic ?? draftId}
          </Heading>
          <Badge
            label={DRAFT_STATUS_LABELS[draft.status] ?? draft.status}
            variant={DRAFT_STATUS_VARIANTS[draft.status] ?? 'neutral'}
          />
          {brandId && <Badge label={brandName} variant="info" />}
          {draft.source?.kind === 'wp_import' && (
            <Badge label="Nhập từ WordPress" variant="warning" />
          )}
        </HStack>
        <Text color="secondary" display="block">
          {draft.brief.keyword && <>Từ khóa: {draft.brief.keyword} · </>}
          {draft.brief.persona_id && <>Persona: {draft.brief.persona_id} · </>}
          {draft.brief.format && <>Định dạng: {draft.brief.format} · </>}
          {draft.sections.length} mục
        </Text>
        {nextStep && (nextStep.anchor !== 'wordpress' || brandId) && (
          <HStack gap={2} wrap="wrap" vAlign="center">
            <Text weight="semibold">{nextStep.label}</Text>
            <Button
              label={workflow?.step === 'exported' ? 'Xem bản nháp' : 'Tiếp tục'}
              variant="primary"
              href={`#${nextStep.anchor}`}
            />
            {workflow?.actor === 'model' && (
              <Text color="secondary">AI chuẩn bị trong phiên kết nối với core.</Text>
            )}
          </HStack>
        )}
        <HStack gap={3} wrap="wrap">
          <Link href="#seo">Nghiên cứu SEO</Link>
          <Link href="#content">Nội dung</Link>
          <Link href="#quality">Kiểm tra chất lượng</Link>
          <Link href="#images">Ảnh</Link>
          {brandId && <Link href="#wordpress">WordPress</Link>}
        </HStack>
      </VStack>

      <Card padding={4}>
        <VStack gap={3}>
          <Heading level={2} id="seo">SEO — nghiên cứu 5 nguồn</Heading>
          <SeoWorkspace
            draftId={draftId}
            profile={seoProfile}
            loadError={seoLoadError}
            readiness={seoReadiness}
            readinessError={seoReadinessError}
            initialKeyword={draft.brief.keyword}
            activeAnchor={nextStep?.anchor}
            draftContentSha={draft.content_sha}
          />
        </VStack>
      </Card>

      {draft.source?.kind === 'wp_import' && (
        <Card padding={4}>
          <VStack gap={3}>
            <Heading level={2} id="rewrite">Viết lại bài WordPress</Heading>
            <WpRewritePanel
              draftId={draftId}
              source={draft.source}
              original={draft.original}
              audit={draft.original_audit ?? null}
              verdict={draft.verdict ?? null}
            />
          </VStack>
        </Card>
      )}

      <Card padding={4}>
        <VStack gap={3}>
          <Heading level={2} id="quality">Cổng chất lượng</Heading>
          <GatePanel
            draftId={draftId}
            format={draft.brief.format ?? 'blog'}
          />
          <Heading level={3}>Kiểm tra từng lớp</Heading>
          <SingleChecks draftId={draftId} />
          {draft.sections.length > 0 && (
            <DraftGeoPanel
              draftId={draftId}
              report={draft.geo?.report}
              isCurrent={draft.geo_status?.report_current ?? false}
            />
          )}
        </VStack>
      </Card>

      <Card padding={4}>
        <VStack gap={3}>
          <Heading level={2} id="content">Nội dung</Heading>
          <SectionEditor
            draftId={draftId}
            brief={{
              ...draft.brief,
              topic: draft.brief.topic ?? draft.brief.title ?? '',
              format: draft.brief.format ?? 'blog',
            }}
            sections={draft.sections}
            outline={draft.outline ?? []}
            hasSeoProfile={Boolean(seoProfile || seoLoadError)}
            hasApprovedOutline={Boolean(seoProfile?.outlines.some(version => version.status === 'approved'))}
          />
        </VStack>
      </Card>

      <Card padding={4}>
        <VStack gap={3}>
          <Heading level={2}>Chấm phương án đoạn văn</Heading>
          <VariantsPanel draftId={draftId} />
        </VStack>
      </Card>

      <Card padding={4}>
        <VStack gap={3}>
          <Heading level={2} id="images">Ảnh của bài</Heading>
          <DraftImagesPanel
            draftId={draftId}
            plan={imagePlan}
            images={imageEntries}
            manifest={isCoreError(manifestRes) ? null : manifestRes}
            manifestError={
              isCoreError(manifestRes) ? manifestRes.error : null
            }
            thumbSrcs={thumbSrcs}
          />
        </VStack>
      </Card>

      {brandId && (
        <Card padding={4}>
          <VStack gap={3}>
            <Heading level={2}>Verdict gu viết</Heading>
            <TasteVerdictPanel
              brandId={brandId}
              draftId={draftId}
              taste={taste}
            />
          </VStack>
        </Card>
      )}

      {brandId && (
        <Card padding={4}>
          <VStack gap={3}>
            <Heading level={2} id="wordpress">Xuất sang WordPress</Heading>
            <WpExportPanel
              brandId={brandId}
              draftId={draftId}
              target={target}
              existingExport={
                draft.wordpress_export
                  ? {
                      wp_post_id: draft.wordpress_export.wp_post_id,
                      edit_link: draft.wordpress_export.edit_link,
                    }
                  : null
              }
              gateSummary={
                draft.gate_history.length > 0
                  ? {
                      passed:
                        draft.gate_history[draft.gate_history.length - 1]
                          .passed,
                      pass: draft.gate_history[
                        draft.gate_history.length - 1
                      ].pass,
                      ranAt:
                        draft.gate_history[draft.gate_history.length - 1]
                          .ran_at ?? null,
                    }
                  : null
              }
              seoReadiness={seoProfile ? seoReadiness : undefined}
              seoReadinessError={seoProfile ? seoReadinessError : undefined}
            />
          </VStack>
        </Card>
      )}

      {brandId && draft.wordpress_export && (
        <Card padding={4}>
          <VStack gap={3}>
            <Heading level={2}>Đồng bộ bản sửa WordPress</Heading>
            <WpSyncPanel draftId={draftId} />
          </VStack>
        </Card>
      )}

      {draft.gate_history.length > 0 && (
        <VStack gap={2}>
          <Heading level={2}>Lịch sử cổng</Heading>
          <GateHistoryTable entries={draft.gate_history} />
          <Text type="supporting" color="secondary" display="block">
            Mỗi lần chạy cổng cuối đều được ghi lại — không lần chạy nào bị
            ghi đè. <Link href="/drafts">Quay lại danh sách</Link>
          </Text>
        </VStack>
      )}

      <Card padding={4}>
        <VStack gap={2}>
          <Heading level={2}>Xóa bản nháp</Heading>
          <Text type="supporting" color="secondary" display="block">
            Xóa vĩnh viễn bản nháp này khỏi core
            {draft.status === 'approved' &&
              ' — bản này đã duyệt qua cổng nên sẽ phải xác nhận kỹ hơn'}
            .
          </Text>
          <DeleteDraftButton
            draftId={draftId}
            title={draft.brief.title ?? draft.brief.topic ?? draftId}
            status={draft.status}
            redirectTo="/drafts"
          />
        </VStack>
      </Card>
    </VStack>
  );
}
