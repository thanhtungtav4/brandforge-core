import {Badge} from '@astryxdesign/core/Badge';
import {Card} from '@astryxdesign/core/Card';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading, Text} from '@astryxdesign/core/Text';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Link} from '@astryxdesign/core/Link';
import {LabeledBar} from '@/components/LabeledBar';
import {CreatePackButton} from '@/components/CreatePackButton';
import {FactsPanel} from '@/components/FactsPanel';
import {PackReview} from '@/components/pack/PackReview';
import {SetupDossierView} from '@/components/setup/SetupDossierView';
import {WpPostsPanel} from '@/components/WpPostsPanel';
import {getBrandDisplayName} from '@/lib/core/brands';
import {
  draftCoverage,
  getBrandSetup,
  getCorpusChoice,
  getDraft,
  getFacts,
  getPack,
  getWordpressTarget,
  isCoreError,
  listCorpora,
  listDrafts,
  listLibraryImages,
  listWordpressPosts,
  type FactsDoc,
  type ImportedDraftInfo,
  type Pack,
  type SetupDossier,
  type WpPostSummary,
} from '@/lib/core/tools';


export const dynamic = 'force-dynamic';

export default async function PackPage({
  params,
}: {
  params: Promise<{brandId: string}>;
}) {
  const {brandId} = await params;
  // The pack read keeps THREE outcomes distinct (Codex review
  // 23 Nov — the old page rendered every failure as "Chưa có gói
  // nghiên cứu"): a real pack; the core's "research pack not
  // found" error, which IS the genuine no-pack state; and any
  // other failure (corrupt pack, core unreachable — callTool
  // throws on transport errors), which renders as an error state
  // carrying the message, never as an invitation to create a pack
  // over whatever is actually stored.
  let pack: Pack | null = null;
  let packLoadError: string | null = null;
  try {
    const packRes = await getPack(brandId);
    if (isCoreError(packRes)) {
      if (!packRes.error.startsWith('research pack not found')) {
        packLoadError = packRes.error;
      }
    } else {
      pack = packRes;
    }
  } catch (err) {
    packLoadError = err instanceof Error ? err.message : String(err);
  }
  // The auxiliary reads share the pack read's honesty rule: a
  // TRANSPORT failure throws out of callTool, and an unguarded
  // throw here used to 500 the whole page (found in scratch
  // verification of this very fix — core stopped, page died before
  // reaching the error state). Capture it and fall back per
  // section; the page-level error return below fires when the
  // auxiliaries failed, because nothing on this page renders
  // honestly without the core.
  let auxError: string | null = null;
  let choiceRes: Awaited<ReturnType<typeof getCorpusChoice>> | undefined;
  let corporaRes: Awaited<ReturnType<typeof listCorpora>> | undefined;
  let factsRes: Awaited<ReturnType<typeof getFacts>> | undefined;
  let setupRes: Awaited<ReturnType<typeof getBrandSetup>> | undefined;
  let libraryRes:
    | Awaited<ReturnType<typeof listLibraryImages>>
    | undefined;
  let brandName = brandId;
  try {
    [choiceRes, corporaRes, brandName, factsRes, setupRes, libraryRes] =
      await Promise.all([
        getCorpusChoice(brandId),
        listCorpora(),
        getBrandDisplayName(brandId),
        getFacts(brandId),
        getBrandSetup(brandId),
        listLibraryImages(brandId),
      ]);
  } catch (err) {
    auxError = err instanceof Error ? err.message : String(err);
  }
  const choice = choiceRes && !isCoreError(choiceRes) ? choiceRes : null;
  const corpora = (
    corporaRes && !isCoreError(corporaRes) ? corporaRes.corpora : []
  ).map(c => ({id: c.id, version: c.version, title: c.title}));
  const factsDoc: FactsDoc | null =
    factsRes && !isCoreError(factsRes) ? factsRes : null;
  const dossier: SetupDossier | null =
    setupRes && !isCoreError(setupRes) ? setupRes : null;
  if (auxError && !packLoadError) {
    packLoadError = auxError;
  }

  const factsCard = (
    <Card padding={4}>
      <VStack gap={3}>
        <Heading level={2}>Sự kiện của brand</Heading>
        <FactsPanel brandId={brandId} doc={factsDoc} />
      </VStack>
    </Card>
  );
  const libraryCard = (
    <Card padding={4}>
      <VStack gap={2}>
        <Heading level={2}>Thư viện ảnh</Heading>
        {!libraryRes || isCoreError(libraryRes) ? (
          <Text color="secondary" display="block">
            {libraryRes?.error ?? auxError ?? 'Không đọc được thư viện ảnh'}
          </Text>
        ) : (
          <>
            <Text color="secondary" display="block">
              {libraryRes.images.length} ảnh ·{' '}
              {libraryRes.images.filter(i => i.ai_tags).length} đã gắn
              tag AI. Bài viết ưu tiên lấy ảnh từ thư viện trước khi
              tạo ảnh mới.
            </Text>
            <Text display="block">
              <Link href={`/brands/${brandId}/images`}>
                Mở thư viện ảnh
              </Link>
            </Text>
          </>
        )}
      </VStack>
    </Card>
  );
  const configCard = (
    <Card padding={4}>
      <VStack gap={2}>
        <Heading level={2}>Cấu hình brand</Heading>
        <Text color="secondary" display="block">
          Hồ sơ chất lượng, giọng brand, persona và style profile của
          brand này.
        </Text>
        <Text display="block">
          <Link href={`/brands/${brandId}/config`}>
            Mở cấu hình brand
          </Link>
        </Text>
      </VStack>
    </Card>
  );
  const dossierCard = dossier ? (
    <Card padding={4}>
      <VStack gap={3}>
        <Heading level={2}>Hồ sơ dựng brand</Heading>
        <SetupDossierView dossier={dossier} compact />
      </VStack>
    </Card>
  ) : null;

  // The WordPress posts browser lives on the brand page because
  // both of its core calls are brand-scoped (the brand's target,
  // the brand's posts) — the draft page only ever sees one draft.
  // A brand without a target gets the configure-first note (the
  // target itself is set in the export panel on any of the
  // brand's draft pages); a target whose listing fails shows the
  // core's error verbatim, never an empty list.
  // The WP reads get the same treatment: a transport throw must
  // not 500 the page — the card shows the failure as its own
  // state instead.
  let targetRes: Awaited<ReturnType<typeof getWordpressTarget>> | undefined;
  let wpFetchError: string | null = null;
  try {
    targetRes = await getWordpressTarget(brandId);
  } catch (err) {
    wpFetchError = err instanceof Error ? err.message : String(err);
  }
  const wpTarget =
    targetRes && !isCoreError(targetRes) ? targetRes : null;
  let wpCard;
  if (wpFetchError) {
    wpCard = (
      <Card padding={4}>
        <VStack gap={2}>
          <Heading level={2}>Bài trên WordPress</Heading>
          <Text color="secondary" display="block">
            Không đọc được đích WordPress từ core: {wpFetchError}
          </Text>
        </VStack>
      </Card>
    );
  } else if (!wpTarget) {
    wpCard = (
      <Card padding={4}>
        <VStack gap={2}>
          <Heading level={2}>Bài trên WordPress</Heading>
          <Text color="secondary" display="block">
            Brand này chưa có đích WordPress — đặt đích ở panel “Xuất
            sang WordPress” trên trang một bản nháp của brand, rồi
            quay lại đây để duyệt và nhập các bài đã đăng.
          </Text>
        </VStack>
      </Card>
    );
  } else {
    let postsRes:
      | Awaited<ReturnType<typeof listWordpressPosts>>
      | undefined;
    try {
      postsRes = await listWordpressPosts(brandId);
    } catch (err) {
      postsRes = {
        error: err instanceof Error ? err.message : String(err),
      };
    }
    const wpListError =
      !postsRes || isCoreError(postsRes) ? postsRes?.error ?? '—' : null;
    const wpPosts: WpPostSummary[] | null =
      postsRes && !isCoreError(postsRes) ? postsRes.posts : null;
    // Which posts already have a live imported draft? Summaries
    // carry no source block, so read this brand's drafts in full
    // (only reached when a target exists — the brand's own draft
    // count, not the whole store).
    const imported: Record<number, ImportedDraftInfo> = {};
    if (wpPosts && wpPosts.length > 0) {
      try {
        const summaries = await listDrafts();
        const own = summaries.drafts.filter(
          d => d.brand_id === brandId && !d.corrupt,
        );
        const full = await Promise.all(
          own.map(d => getDraft(d.draft_id).catch(() => null)),
        );
        for (const d of full) {
          if (!d || isCoreError(d)) continue;
          if (
            d.source?.kind === 'wp_import' &&
            d.source.wp_post_id &&
            d.status !== 'superseded'
          ) {
            imported[d.source.wp_post_id] = {
              draft_id: d.draft_id,
              draft_status: d.status,
              verdict: d.verdict?.verdict ?? null,
              ...draftCoverage(d),
            };
          }
        }
      } catch {
        // The imported map is a rendering aid — if it cannot be
        // built, rows fall back to import buttons and the core's
        // own duplicate refusal (surfaced verbatim) is the guard.
      }
    }
    wpCard = (
      <Card padding={4}>
        <VStack gap={3}>
          <Heading level={2}>Bài trên WordPress</Heading>
          <WpPostsPanel
            brandId={brandId}
            siteUrl={wpTarget.site_url}
            credentialsConfigured={wpTarget.credentials_configured}
            initialPosts={wpPosts}
            listError={wpListError}
            imported={imported}
          />
        </VStack>
      </Card>
    );
  }

  const packErrorCard = packLoadError ? (
    <Card padding={4}>
      <VStack gap={2}>
        <Heading level={2}>Không đọc được gói nghiên cứu</Heading>
        <Text display="block">
          Core trả lỗi khi đọc gói của brand này — đây không phải
          trạng thái “chưa có gói”, và tạo gói mới lúc này có thể
          ghi đè lên dữ liệu đang có. Lỗi từ core:
        </Text>
        <Text color="secondary" display="block">
          {packLoadError}
        </Text>
        <Text display="block">
          <Link href={`/brands/${brandId}/pack`}>Tải lại trang</Link>{' '}
          — nếu lỗi vẫn còn, kiểm tra core có đang chạy không rồi
          thử lại.
        </Text>
      </VStack>
    </Card>
  ) : null;

  // Pack read fine but the auxiliary reads failed (transport):
  // the pack UI below needs corpora/facts to render honestly, so
  // the whole page takes the error state.
  if (pack && auxError) {
    return (
      <VStack gap={4}>
        <Heading level={1}>Gói nghiên cứu — {brandName}</Heading>
        {packErrorCard}
        {configCard}
      </VStack>
    );
  }

  if (!pack) {
    return (
      <VStack gap={4}>
        <Heading level={1}>Gói nghiên cứu — {brandName}</Heading>
        {packLoadError ? (
          packErrorCard
        ) : (
          <>
            <EmptyState
              title="Chưa có gói nghiên cứu"
              description="Gói nghiên cứu gom các nguồn AI đã đọc và các mục cấu hình AI đề xuất cho brand này."
            />
            <CreatePackButton brandId={brandId} />
          </>
        )}
        {libraryCard}
        {configCard}
        {wpCard}
        {factsCard}
        {dossierCard}
      </VStack>
    );
  }

  const counts = pack.counts.by_status;
  // "Đã xử lý" counts every decided state — approved, EDITED,
  // rejected, applied (review M4: edited used to vanish from the
  // count, so a fully-decided pack could read "Đã xử lý 2/3 ·
  // còn 0 chờ").
  const decided =
    (counts.approved ?? 0) +
    (counts.edited ?? 0) +
    (counts.rejected ?? 0) +
    (counts.applied ?? 0);
  const total = pack.counts.items_total;

  return (
    <VStack gap={4}>
      <VStack gap={2}>
        <HStack gap={2} vAlign="center" wrap="wrap">
          <Heading level={1}>Gói nghiên cứu — {brandName}</Heading>
          <Badge label={`Bản ${pack.version}`} variant="info" />
          {choice ? (
            <Badge
              label={`Kho đang dùng: ${choice.corpus_id} v${choice.version}`}
              variant="success"
            />
          ) : (
            <Badge label="Chưa gắn kho văn phong" variant="neutral" />
          )}
        </HStack>
        <Text color="secondary" display="block">
          Mục đang vướng mâu thuẫn bị khóa cho đến khi mâu thuẫn được xử
          lý ở ngay đầu trang.
        </Text>
        <LabeledBar
          label="Tiến độ duyệt gói"
          value={decided}
          max={Math.max(total, 1)}
          valueText={`Đã xử lý ${decided}/${total} mục · còn ${counts.proposed ?? 0} chờ`}
          variant={decided === total && total > 0 ? 'success' : 'accent'}
        />
        <HStack gap={2} wrap="wrap">
          <Badge label={`Chờ duyệt: ${counts.proposed ?? 0}`} variant="warning" />
          <Badge label={`Đã duyệt: ${counts.approved ?? 0}`} variant="success" />
          <Badge label={`Đã sửa: ${counts.edited ?? 0}`} variant="info" />
          <Badge label={`Đã bỏ: ${counts.rejected ?? 0}`} variant="neutral" />
          <Badge label={`Đã áp dụng: ${counts.applied ?? 0}`} variant="info" />
          {pack.counts.open_contradictions.length > 0 && (
            <Badge
              label={`Mâu thuẫn mở: ${pack.counts.open_contradictions.length}`}
              variant="error"
            />
          )}
        </HStack>
      </VStack>
      <PackReview brandId={brandId} pack={pack} corpora={corpora} />
      {libraryCard}
      {configCard}
      {wpCard}
      {factsCard}
      {dossierCard}
    </VStack>
  );
}
