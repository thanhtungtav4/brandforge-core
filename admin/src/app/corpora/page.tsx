import {Badge} from '@astryxdesign/core/Badge';
import {Card} from '@astryxdesign/core/Card';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Grid} from '@astryxdesign/core/Grid';
import {Heading, Text} from '@astryxdesign/core/Text';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Link} from '@astryxdesign/core/Link';
import {LabeledBar} from '@/components/LabeledBar';
import {CorpusChoiceControl} from '@/components/CorpusChoiceControl';
import {CreateCorpusForm} from '@/components/CreateCorpusForm';
import {UnregisterCorpusButton} from '@/components/UnregisterCorpusButton';
import {listBrandStatuses} from '@/lib/core/brands';
import {isCoreError, listCorpora, listStyleProfiles} from '@/lib/core/tools';


export const dynamic = 'force-dynamic';

export default async function CorporaPage() {
  const [corporaRes, brands, profilesRes] = await Promise.all([
    listCorpora(),
    listBrandStatuses(),
    listStyleProfiles(),
  ]);
  const corpora = isCoreError(corporaRes) ? [] : corporaRes.corpora;
  const profiles = isCoreError(profilesRes) ? [] : profilesRes.profiles;
  const maxWords = Math.max(1, ...corpora.map(c => c.word_count));

  return (
    <VStack gap={4}>
      <VStack gap={1}>
        <Heading level={1}>Kho văn phong</Heading>
        <Text color="secondary" display="block">
          Kho được đăng ký một lần ở cấp hệ thống — mỗi brand chỉ chọn một
          kho để bám theo. Thanh dài ngắn cho thấy độ lớn tương đối của
          từng kho.
        </Text>
      </VStack>

      {corpora.length === 0 ? (
        <EmptyState
          title="Chưa có kho nào"
          description="Đăng ký kho đầu tiên bằng biểu mẫu bên dưới."
        />
      ) : (
        <Grid columns={{minWidth: 320, max: 3}} gap={4}>
          {corpora.map(corpus => (
            <Card key={`${corpus.id}@${corpus.version}`} padding={4}>
              <VStack gap={2}>
                <HStack gap={2} vAlign="center">
                  <Heading level={3}>{corpus.title || corpus.id}</Heading>
                  <Badge label={`v${corpus.version}`} variant="info" />
                </HStack>
                <Text type="supporting" color="secondary" display="block">
                  {corpus.id} · {corpus.kind} · {corpus.sample_count} mẫu
                </Text>
                <LabeledBar
                  label="Số từ trong kho"
                  value={corpus.word_count}
                  max={maxWords}
                  valueText={`${corpus.word_count.toLocaleString('vi-VN')} từ`}
                />
                <Text type="supporting" color="secondary" display="block">
                  Căn cứ hợp lệ: {corpus.legitimacy_basis}
                </Text>
                <Text display="block">
                  <Link href={`/corpora/${corpus.id}`}>
                    Xem chi tiết kho →
                  </Link>
                </Text>
                <UnregisterCorpusButton
                  corpusId={corpus.id}
                  title={corpus.title || corpus.id}
                />
              </VStack>
            </Card>
          ))}
        </Grid>
      )}

      <Card padding={4}>
        <VStack gap={3}>
          <Heading level={2}>Đăng ký kho mới</Heading>
          <CreateCorpusForm profiles={profiles} />
        </VStack>
      </Card>

      <Card padding={4}>
        <VStack gap={3}>
          <Heading level={2}>Brand nào dùng kho nào</Heading>
          {brands.map(brand => (
            <CorpusChoiceControl
              key={brand.brandId}
              brandId={brand.brandId}
              brandName={brand.name}
              current={
                brand.corpusChoice
                  ? {
                      corpus_id: brand.corpusChoice.corpus_id,
                      version: brand.corpusChoice.version,
                    }
                  : null
              }
              corpora={corpora.map(c => ({
                corpus_id: c.id,
                version: c.version,
                word_count: c.word_count,
              }))}
            />
          ))}
        </VStack>
      </Card>
    </VStack>
  );
}
