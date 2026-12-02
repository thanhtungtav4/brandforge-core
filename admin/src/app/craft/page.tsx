import {Badge} from '@astryxdesign/core/Badge';
import {Card} from '@astryxdesign/core/Card';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading, Text} from '@astryxdesign/core/Text';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {CraftCardBrowser} from '@/components/craft/CraftCardBrowser';
import {GlossaryBrowser} from '@/components/craft/GlossaryBrowser';
import {
  getCraftCards,
  getDomainGlossary,
  getExemplars,
  isCoreError,
  type Exemplar,
} from '@/lib/core/tools';

export const dynamic = 'force-dynamic';

const EXEMPLAR_FORMATS = [
  {id: 'blog_intro', label: 'Blog — mở bài'},
  {id: 'product', label: 'Sản phẩm'},
  {id: 'social', label: 'Mạng xã hội'},
  {id: 'email', label: 'Email'},
  {id: 'comparison', label: 'So sánh'},
];

/**
 * Thư viện kỹ thuật (round 9) — Layer 4 of the core, read-only:
 * technique cards (trigger-retrieved, exactly as the writing
 * flow gets them), the domain glossary, and the per-format
 * exemplar passages. The library is curated in the core; this
 * page only displays it — there are deliberately no edit
 * controls here.
 */
export default async function CraftLibraryPage() {
  const [cardsRes, glossaryRes, ...exemplarRes] = await Promise.all([
    getCraftCards('blog'),
    getDomainGlossary(''),
    ...EXEMPLAR_FORMATS.map(f => getExemplars(f.id)),
  ]);
  const glossary =
    glossaryRes && !isCoreError(glossaryRes) ? glossaryRes : null;
  const exemplarGroups = EXEMPLAR_FORMATS.map((f, i) => ({
    ...f,
    exemplars: (exemplarRes[i]?.exemplars ?? []) as Exemplar[],
  })).filter(g => g.exemplars.length > 0);

  return (
    <VStack gap={4}>
      <VStack gap={1}>
        <HStack gap={2} vAlign="center">
          <Heading level={1}>Thư viện kỹ thuật</Heading>
          <Badge label="Layer 4 · Chỉ xem" variant="neutral" />
        </HStack>
        <Text color="secondary" display="block">
          Thẻ kỹ thuật, từ điển ngành và bài mẫu neo văn phong do
          core tuyển chọn và quản lý — trang này chỉ hiển thị,
          không sửa tại đây. Thẻ kỹ thuật là nguyên tắc đã chưng
          cất diễn giải lại, không chép nguyên văn từ sách.
        </Text>
      </VStack>

      <Card padding={4}>
        <VStack gap={3}>
          <Heading level={2}>Thẻ kỹ thuật</Heading>
          <CraftCardBrowser initialCards={cardsRes.cards ?? []} />
        </VStack>
      </Card>

      <Card padding={4}>
        <VStack gap={3}>
          <Heading level={2}>Từ điển ngành</Heading>
          {glossary ? (
            <GlossaryBrowser glossary={glossary} />
          ) : (
            <EmptyState
              title="Không đọc được từ điển"
              description={
                glossaryRes && isCoreError(glossaryRes)
                  ? glossaryRes.error
                  : 'Core không trả về từ điển.'
              }
            />
          )}
        </VStack>
      </Card>

      <Card padding={4}>
        <VStack gap={3}>
          <Heading level={2}>Bài mẫu neo văn phong</Heading>
          <Text type="supporting" color="secondary" display="block">
            Các đoạn mẫu gốc được viết riêng làm neo văn phong cho
            từng định dạng (Layer 4 — few-shot), kèm lý do chúng
            hiệu quả.
          </Text>
          {exemplarGroups.length === 0 ? (
            <EmptyState
              title="Chưa có bài mẫu"
              description="Core không trả về bài mẫu nào."
            />
          ) : (
            exemplarGroups.map(group => (
              <VStack key={group.id} gap={2}>
                <Text weight="semibold" display="block">
                  {group.label}
                </Text>
                {group.exemplars.map(ex => (
                  <VStack key={ex.id} gap={1}>
                    <Text display="block">{ex.text}</Text>
                    {(ex.why_it_works ?? []).map((why, i) => (
                      <Text
                        key={i}
                        type="supporting"
                        color="secondary"
                        display="block">
                        • {why}
                      </Text>
                    ))}
                  </VStack>
                ))}
              </VStack>
            ))
          )}
        </VStack>
      </Card>
    </VStack>
  );
}
