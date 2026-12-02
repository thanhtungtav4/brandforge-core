import {Badge} from '@astryxdesign/core/Badge';
import {Card} from '@astryxdesign/core/Card';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Grid} from '@astryxdesign/core/Grid';
import {Heading, Text} from '@astryxdesign/core/Text';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Link} from '@astryxdesign/core/Link';
import {AddLibraryImageForm} from '@/components/images/AddLibraryImageForm';
import {LibraryImageCard} from '@/components/images/LibraryImageCard';
import {getBrandDisplayName} from '@/lib/core/brands';
import {isCoreError, listLibraryImages} from '@/lib/core/tools';
import {displaySrcForRef, isMissingLocalFile} from '@/lib/images';

export const dynamic = 'force-dynamic';

/**
 * The brand's image library (gap #2). Entries are refs + metadata
 * in the core; this page is where Smith can finally SEE them —
 * thumbnails for refs that resolve on this machine, an explicit
 * placeholder state for refs that do not — and manage the two
 * things the core honestly supports: adding entries (whose re-add
 * is also the replace path) and recording AI tags produced
 * outside the admin.
 */
export default async function BrandImagesPage({
  params,
}: {
  params: Promise<{brandId: string}>;
}) {
  const {brandId} = await params;
  const [libRes, brandName] = await Promise.all([
    listLibraryImages(brandId),
    getBrandDisplayName(brandId),
  ]);

  if (isCoreError(libRes)) {
    return (
      <VStack gap={4}>
        <Heading level={1}>Thư viện ảnh — {brandName}</Heading>
        <EmptyState title="Không mở được thư viện ảnh" description={libRes.error} />
      </VStack>
    );
  }

  const images = libRes.images;
  const tagged = images.filter(i => i.ai_tags).length;
  const clientCount = images.filter(i => i.source === 'client').length;
  const aiCount = images.filter(i => i.source === 'ai').length;

  return (
    <VStack gap={4}>
      <VStack gap={2}>
        <HStack gap={2} vAlign="center" wrap="wrap">
          <Heading level={1}>Thư viện ảnh — {brandName}</Heading>
          <Badge label={`${images.length} ảnh`} variant="info" />
        </HStack>
        <HStack gap={2} wrap="wrap">
          <Badge
            label={`Đã gắn tag AI: ${tagged}/${images.length}`}
            variant={tagged === images.length && images.length > 0 ? 'success' : 'warning'}
          />
          <Badge label={`Ảnh khách: ${clientCount}`} variant="success" />
          <Badge label={`Ảnh AI: ${aiCount}`} variant="info" />
        </HStack>
        <Text color="secondary" display="block">
          Thư viện là nguồn ảnh đầu tiên khi điền ảnh cho bài — có
          ảnh phù hợp trong thư viện thì không tạo ảnh mới.{' '}
          <Link href={`/brands/${brandId}/pack`}>
            Quay lại gói nghiên cứu
          </Link>
        </Text>
      </VStack>

      {images.length === 0 ? (
        <EmptyState
          title="Thư viện chưa có ảnh nào"
          description="Thêm ảnh thật của brand ở form bên dưới — sau đó các bài viết sẽ ưu tiên lấy ảnh từ đây."
        />
      ) : (
        <Grid columns={{minWidth: 340, max: 3}} gap={4}>
          {images.map(image => (
            <LibraryImageCard
              key={image.id}
              brandId={brandId}
              image={image}
              thumbSrc={displaySrcForRef(image.ref)}
              missingFile={isMissingLocalFile(image.ref)}
            />
          ))}
        </Grid>
      )}

      <Card padding={4}>
        <VStack gap={3}>
          <Heading level={2}>Thêm ảnh vào thư viện</Heading>
          <AddLibraryImageForm brandId={brandId} />
        </VStack>
      </Card>
    </VStack>
  );
}
