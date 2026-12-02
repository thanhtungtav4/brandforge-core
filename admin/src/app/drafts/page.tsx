import {Card} from '@astryxdesign/core/Card';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading, Text} from '@astryxdesign/core/Text';
import {VStack} from '@astryxdesign/core/Layout';
import {CreateDraftForm} from '@/components/drafts/CreateDraftForm';
import {DraftsExplorer} from '@/components/DraftsExplorer';
import {listBrandStatuses} from '@/lib/core/brands';
import {
  getQualityFormats,
  isCoreError,
  listDrafts,
} from '@/lib/core/tools';

export const dynamic = 'force-dynamic';

export default async function DraftsPage({
  searchParams,
}: {
  searchParams: Promise<{brand?: string; status?: string; create?: string}>;
}) {
  const {brand, status, create} = await searchParams;
  const [res, brands, formats] = await Promise.all([
    listDrafts(),
    listBrandStatuses(),
    getQualityFormats(),
  ]);
  const drafts = isCoreError(res) ? [] : res.drafts;
  return (
    <VStack gap={4}>
      <VStack gap={1}>
        <Heading level={1}>Bản nháp</Heading>
        <Text color="secondary" display="block">
          Mở một bản nháp để xem cổng chất lượng, chấm verdict gu viết và
          xuất bản nháp WordPress.
        </Text>
      </VStack>
      <Card padding={4}>
        <CreateDraftForm
          brands={brands.map(b => ({brandId: b.brandId, name: b.name}))}
          formats={formats}
          initialBrand={brand}
          initiallyOpen={create === '1'}
        />
      </Card>
      {drafts.length === 0 ? (
        <EmptyState
          title="Chưa có bản nháp nào"
          description="Bản nháp do model chủ nhà viết qua core sẽ hiện ở đây."
        />
      ) : (
        <DraftsExplorer
          drafts={drafts}
          brands={brands.map(b => ({
            brandId: b.brandId,
            name: b.name,
            simulated: b.simulated,
          }))}
          initialBrand={brand}
          initialStatus={status}
        />
      )}
    </VStack>
  );
}
