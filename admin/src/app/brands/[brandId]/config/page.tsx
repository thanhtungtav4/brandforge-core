import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading, Text} from '@astryxdesign/core/Text';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Link} from '@astryxdesign/core/Link';
import {Banner} from '@astryxdesign/core/Banner';
import {CorpusChoiceControl} from '@/components/CorpusChoiceControl';
import {FactsPanel} from '@/components/FactsPanel';
import {BrandVoicePanel} from '@/components/config/BrandVoicePanel';
import {ConfigSection} from '@/components/config/ConfigSection';
import {DangerZone} from '@/components/config/DangerZone';
import {PersonaPanel} from '@/components/config/PersonaPanel';
import {QualityProfilePanel} from '@/components/config/QualityProfilePanel';
import {StylePanel} from '@/components/config/StylePanel';
import {TastePanel} from '@/components/config/TastePanel';
import {WordpressSettings} from '@/components/config/WordpressSettings';
import {getBrandDisplayName} from '@/lib/core/brands';
import {
  getBrand,
  getBrandDraftById,
  getCorpusChoice,
  getFacts,
  getPersona,
  getQualityFormats,
  getQualityProfile,
  getTasteStatus,
  getWordpressTarget,
  isCoreError,
  listQualityProfiles,
  listCorpora,
  listStyleProfiles,
  listTasteEntries,
  type BrandConfigDoc,
  type QualityProfile,
} from '@/lib/core/tools';

export const dynamic = 'force-dynamic';

/**
 * Brand configuration (round 8, extended round 9): Quality
 * Profile (per format in the core; the budget bar from the
 * settled design), Brand Voice (live config vs the brand draft,
 * whose editor now saves through update_brand_draft), Persona
 * (read-only, resolved per brand), Style Profiles, and the
 * brand's taste layer (status, profile building, article
 * import). All numbers come from the core; this page only
 * composes them.
 */
export default async function BrandConfigPage({
  params,
}: {
  params: Promise<{brandId: string}>;
}) {
  const {brandId} = await params;
  const isServerBrand = brandId === 'moc-brew';

  const [
    brandName,
    formats,
    personaRes,
    styleRes,
    liveRes,
    draftRes,
    customsRes,
    tasteRes,
    tasteEntriesRes,
    wpTargetRes,
    factsRes,
    choiceRes,
    corporaRes,
  ] = await Promise.all([
    getBrandDisplayName(brandId),
    getQualityFormats(),
    getPersona(brandId),
    listStyleProfiles(),
    isServerBrand ? getBrand() : Promise.resolve(null),
    getBrandDraftById(brandId),
    listQualityProfiles(),
    getTasteStatus(brandId),
    listTasteEntries(brandId),
    getWordpressTarget(brandId),
    getFacts(brandId),
    getCorpusChoice(brandId),
    listCorpora(),
  ]);
  const wpSiteUrl =
    wpTargetRes && !isCoreError(wpTargetRes)
      ? (wpTargetRes.site_url ?? null)
      : null;
  const qualityCustoms =
    customsRes && !isCoreError(customsRes) ? customsRes.profiles : [];
  const taste =
    tasteRes && !isCoreError(tasteRes) ? tasteRes : null;
  const tasteEntries =
    tasteEntriesRes && !isCoreError(tasteEntriesRes)
      ? tasteEntriesRes.entries
      : [];

  const defaultFormat = formats.includes('blog')
    ? 'blog'
    : (formats[0] ?? 'blog');
  const qualityRes = await getQualityProfile(defaultFormat);
  const qualityProfile: QualityProfile | null = isCoreError(qualityRes)
    ? null
    : qualityRes;

  const liveDoc: BrandConfigDoc | null =
    liveRes && !isCoreError(liveRes) ? liveRes : null;
  const liveError =
    liveRes && isCoreError(liveRes) ? liveRes.error : null;
  const draftDoc: BrandConfigDoc | null =
    draftRes && !isCoreError(draftRes) ? draftRes : null;
  const draftError =
    draftRes && isCoreError(draftRes) ? draftRes.error : null;
  const persona = personaRes && !isCoreError(personaRes) ? personaRes : null;
  const personaError =
    personaRes && isCoreError(personaRes) ? personaRes.error : null;
  const styleSummaries =
    styleRes && !isCoreError(styleRes) ? styleRes.profiles : [];

  return (
    <VStack gap={4}>
      <VStack gap={2}>
        <Heading level={1}>Cấu hình brand — {brandName}</Heading>
        <HStack gap={3}>
          <Text display="block"><Link href="/settings">Tất cả cài đặt</Link></Text>
          <Text display="block">
            <Link href={`/brands/${brandId}/pack`}>Gói nghiên cứu</Link>
          </Text>
          <Text display="block">
            <Link href={`/brands/${brandId}/images`}>Thư viện ảnh</Link>
          </Text>
          <Text color="secondary" display="block">
            Cấu hình brand (đang mở)
          </Text>
        </HStack>
      </VStack>

      <VStack gap={2}>
        <Text color="secondary">Đi đến phần cần chỉnh</Text>
        <HStack gap={3} wrap="wrap">
          <Link href="#voice">Giọng brand</Link><Link href="#facts">Sự kiện</Link><Link href="#persona">Persona</Link><Link href="#corpus">Kho văn phong</Link><Link href="#wordpress">WordPress</Link><Link href="#quality">Chất lượng</Link><Link href="#style">Style</Link><Link href="#taste">Gu viết</Link>
        </HStack>
      </VStack>

      <ConfigSection id="quality" title="Hồ sơ chất lượng" description="Điều chỉnh tiêu chí đánh giá theo định dạng nội dung.">
          {qualityProfile ? (
            <QualityProfilePanel
              formats={formats}
              initialProfile={qualityProfile}
              initialCustoms={qualityCustoms}
            />
          ) : (
            <EmptyState
              title="Không đọc được hồ sơ chất lượng"
              description={
                isCoreError(qualityRes)
                  ? qualityRes.error
                  : 'Core không trả về hồ sơ.'
              }
            />
          )}
      </ConfigSection>

      <ConfigSection id="voice" title="Giọng brand" description="Thiết lập giọng điệu, từ vựng và phong cách hình ảnh.">
          <BrandVoicePanel
            brandId={brandId}
            isServerBrand={isServerBrand}
            liveDoc={liveDoc}
            liveError={liveError}
            draftDoc={draftDoc}
            draftError={draftError}
          />
      </ConfigSection>

      <ConfigSection id="facts" title="Sự kiện của brand" description="Quản lý thông tin đã xác minh để kiểm tra nội dung.">
          {isCoreError(factsRes) && !factsRes.error.startsWith("no facts stored for brand_id ") ? <Banner status="warning" title="Chưa đọc được sự kiện" description={factsRes.error} /> : <FactsPanel brandId={brandId} doc={isCoreError(factsRes) ? null : factsRes} />}
          <Text color="secondary">Các mục đề xuất và mâu thuẫn cần được duyệt trong <Link href={`/brands/${brandId}/pack`}>gói nghiên cứu</Link>.</Text>
      </ConfigSection>

      <ConfigSection id="persona" title="Persona" description="Thiết lập người viết và cách xưng hô của brand.">
          <PersonaPanel
            brandId={brandId}
            persona={persona}
            error={personaError}
            canSetDefault={!isServerBrand && Boolean(draftDoc)}
          />
      </ConfigSection>

      <ConfigSection id="corpus" title="Kho văn phong" description="Chọn kho mẫu văn phong áp dụng cho brand.">
          {isCoreError(corporaRes) ? <Banner status="error" title="Không đọc được kho văn phong" description={corporaRes.error} /> : isCoreError(choiceRes) && !choiceRes.error.endsWith(' has no corpus choice') ? <Banner status="error" title="Không đọc được lựa chọn kho văn phong" description={choiceRes.error} /> : <CorpusChoiceControl brandId={brandId} brandName={brandName} current={isCoreError(choiceRes) ? null : {corpus_id: choiceRes.corpus_id, version: choiceRes.version}} corpora={corporaRes.corpora.map(c => ({corpus_id: c.id, version: c.version, word_count: c.word_count}))} />}
          <Text color="secondary"><Link href="/corpora">Tạo hoặc quản lý kho dùng chung</Link></Text>
      </ConfigSection>

      <ConfigSection id="wordpress" title="WordPress" description="Thiết lập website nhận bản nháp và thông tin kết nối.">
          {wpTargetRes && isCoreError(wpTargetRes) && !wpTargetRes.error.startsWith('no WordPress target configured') ? <Banner status="error" title="Không đọc được cấu hình WordPress" description={wpTargetRes.error} /> : <WordpressSettings brandId={brandId} target={wpTargetRes && !isCoreError(wpTargetRes) ? wpTargetRes : null} />}
      </ConfigSection>

      <ConfigSection id="style" title="Style profile" description="Đối chiếu và quản lý các profile văn phong.">
          <StylePanel brandId={brandId} summaries={styleSummaries} />
      </ConfigSection>

      <ConfigSection id="taste" title="Gu viết (taste)" description="Học gu viết từ các bài được bạn đánh giá.">
          <TastePanel brandId={brandId} taste={taste} entries={tasteEntries} />
      </ConfigSection>

      <ConfigSection id="danger" title="Vùng nguy hiểm" description="Gỡ kết nối WordPress hoặc xóa brand.">
          <DangerZone brandId={brandId} wpSiteUrl={wpSiteUrl} />
      </ConfigSection>
    </VStack>
  );
}
