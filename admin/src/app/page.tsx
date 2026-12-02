import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Grid} from '@astryxdesign/core/Grid';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Link} from '@astryxdesign/core/Link';
import {List, ListItem} from '@astryxdesign/core/List';
import {Heading, Text} from '@astryxdesign/core/Text';
import {listBrandStatuses, type BrandStatus} from '@/lib/core/brands';
import {getDraftWorkflow, getSeoProfile, isCoreError, listDrafts, type DraftSummary} from '@/lib/core/tools';
import {DRAFT_WORKFLOW_STEPS} from '@/lib/draftWorkflow';
import {DRAFT_STATUS_LABELS, SEO_STATE_LABELS} from '@/lib/labels';

export const dynamic = 'force-dynamic';
type RecentDraft = {draft: DraftSummary; brandName: string; next: string; anchor?: string};

function nextStep(state: string): string {
  switch (state) {
    case 'collecting': return 'Tiếp tục thu thập nguồn';
    case 'analyzing': return 'Tiếp tục phân tích nguồn';
    case 'direction_review': return 'Xem và quyết định hướng bài';
    case 'outline_review': return 'Xem và duyệt dàn ý';
    case 'writing': return 'Tiếp tục viết bài';
    case 'reviewing': return 'Kiểm tra và review bài';
    case 'exported': return 'Đã xuất WordPress';
    default: return SEO_STATE_LABELS[state] ?? 'Mở hồ sơ SEO';
  }
}

async function loadWorkspace(): Promise<{brands: BrandStatus[]; drafts: RecentDraft[]; error: string | null}> {
  try {
    const [brands, result] = await Promise.all([listBrandStatuses(), listDrafts()]);
    if (isCoreError(result)) return {brands, drafts: [], error: result.error};
    const names = new Map(brands.map(brand => [brand.brandId, brand.name]));
    const simulated = new Set(brands.filter(brand => brand.simulated).map(brand => brand.brandId));
    const recent = result.drafts.filter(draft => !draft.corrupt && !simulated.has(draft.brand_id))
      .sort((a, b) => b.updated.localeCompare(a.updated)).slice(0, 8);
    const drafts = await Promise.all(recent.map(async draft => {
      let next = DRAFT_STATUS_LABELS[draft.status] ?? draft.status;
      try {
        const workflow = await getDraftWorkflow(draft.draft_id);
        const action = !isCoreError(workflow) ? DRAFT_WORKFLOW_STEPS[workflow.step] : undefined;
        if (action) return {
          draft,
          brandName: names.get(draft.brand_id) ?? draft.brand_id,
          next: action.label,
          anchor: action.anchor,
        };
        const profile = await getSeoProfile(draft.draft_id);
        if (!isCoreError(profile)) next = nextStep(profile.state);
        else if (!profile.error.startsWith('seo profile not found')) next = 'Không đọc được hồ sơ SEO';
      } catch {
        next = 'Không kết nối được hồ sơ SEO';
      }
      return {draft, brandName: names.get(draft.brand_id) ?? draft.brand_id, next};
    }));
    return {brands, drafts, error: null};
  } catch (error) {
    return {brands: [], drafts: [], error: error instanceof Error ? error.message : String(error)};
  }
}

export default async function DashboardPage() {
  const {brands, drafts, error} = await loadWorkspace();
  const realBrands = brands.filter(brand => !brand.simulated);
  const needsAttention = realBrands.filter(brand => brand.pack && (brand.pack.openContradictions > 0 || brand.pack.proposed > 0));
  return (
    <VStack gap={6}>
      <VStack gap={3}>
        <Text type="supporting" color="secondary">Brandforge · Không gian làm việc</Text>
        <Heading level={1}>Việc của bạn, rõ ràng hơn.</Heading>
        <Text color="secondary" display="block">Bắt đầu một bài viết hoặc tiếp tục những quyết định đang chờ bạn.</Text>
        <HStack gap={2} wrap="wrap">
          <Button label="Tạo bài viết" variant="primary" href="/drafts?create=1" />
          <Button label="Thêm brand" variant="secondary" href="/brands/new" />
        </HStack>
      </VStack>
      {error && <Banner status="error" title="Chưa tải được công việc" description={`Kiểm tra kết nối core rồi tải lại trang. ${error}`} />}
      <Grid columns={{minWidth: 320, max: 2}} gap={4} align="start">
        <Card padding={4}>
          <VStack gap={3}>
            <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
              <VStack gap={0.5}><Text type="supporting" color="secondary">01 · Cần bạn quyết định</Text><Heading level={2}>Việc cần xử lý</Heading></VStack>
              <Link href="/settings">Xem cấu hình</Link>
            </HStack>
            {needsAttention.length ? <List hasDividers edge="flush">
              {needsAttention.map(brand => <ListItem key={brand.brandId} href={`/brands/${encodeURIComponent(brand.brandId)}/pack`}
                label={brand.name} description={<Text color="secondary">{brand.pack!.openContradictions > 0 ? `${brand.pack!.openContradictions} mâu thuẫn cần xử lý · ` : ''}{brand.pack!.proposed} mục chờ duyệt</Text>}
                endContent={<Text color="secondary">Xem →</Text>} />)}
            </List> : error || realBrands.some(brand => !brand.pack) ? <Text color="secondary">Chưa thể xác định đầy đủ việc cần xử lý. Mở hồ sơ từng brand để kiểm tra.</Text> : <EmptyState isCompact title="Chưa có quyết định đang chờ" description="Mâu thuẫn và các mục chờ duyệt của brand sẽ xuất hiện ở đây." />}
          </VStack>
        </Card>
        <Card padding={4}>
          <VStack gap={3}>
            <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
              <VStack gap={0.5}><Text type="supporting" color="secondary">02 · Tiếp tục công việc</Text><Heading level={2}>Bài viết gần đây</Heading></VStack>
              <Link href="/drafts">Tất cả bài viết</Link>
            </HStack>
            {drafts.length ? <List hasDividers edge="flush">
              {drafts.map(({draft, brandName, next, anchor}) => <ListItem key={draft.draft_id} href={`/drafts/${encodeURIComponent(draft.draft_id)}${anchor ? `#${anchor}` : ''}`}
                label={draft.title || 'Bài viết chưa có tiêu đề'} description={<Text color="secondary">{brandName} · {next}</Text>}
                endContent={<Text color="secondary">Mở →</Text>} />)}
            </List> : error ? <Text color="secondary">Chưa thể tải danh sách bài viết.</Text> : <EmptyState isCompact title="Chưa có bài viết" description="Tạo bài đầu tiên để bắt đầu làm việc với brand." actions={<Button label="Tạo bài viết" href="/drafts?create=1" variant="secondary" />} />}
          </VStack>
        </Card>
      </Grid>
      <VStack gap={3}>
        <HStack hAlign="between" vAlign="center" wrap="wrap" gap={2}>
          <VStack gap={0.5}><Text type="supporting" color="secondary">03 · Thương hiệu</Text><Heading level={2}>Brand của bạn</Heading></VStack>
          <Link href="/settings">Cài đặt và tài nguyên</Link>
        </HStack>
        {realBrands.length ? <List hasDividers>
          {realBrands.map(brand => <ListItem key={brand.brandId} href={`/brands/${encodeURIComponent(brand.brandId)}/config`}
            label={brand.name} description={<Text color="secondary">{brand.draftsTotal} bài viết · {brand.factsCount === null ? 'Chưa đọc được thông tin' : `${brand.factsCount} sự kiện`}{brand.corpusChoice ? ' · Đã chọn kho văn phong' : ' · Chưa chọn kho văn phong'}</Text>}
            endContent={<Text color="secondary">Cấu hình →</Text>} />)}
        </List> : !error && <EmptyState title="Chưa có brand" description="Thêm brand để lưu thông tin và tạo bài viết." actions={<Button label="Thêm brand" href="/brands/new" variant="primary" />} />}
      </VStack>
    </VStack>
  );
}
