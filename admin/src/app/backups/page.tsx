import {Banner} from '@astryxdesign/core/Banner';
import {Heading, Text} from '@astryxdesign/core/Text';
import {VStack} from '@astryxdesign/core/Layout';
import {BackupsPanel} from '@/components/backups/BackupsPanel';
import {isCoreError, listBackups} from '@/lib/core/tools';

export const dynamic = 'force-dynamic';

/**
 * Sao lưu & khôi phục (gap #7): the core's backup archives, listed
 * from list_backups, with create + preview + confirmed restore
 * wired through the panel. A core error renders as a banner, never
 * as an empty list pretending there are no backups.
 */
export default async function BackupsPage() {
  const res = await listBackups();
  const failed = isCoreError(res);
  return (
    <VStack gap={4}>
      <VStack gap={1}>
        <Heading level={1}>Sao lưu &amp; khôi phục</Heading>
        <Text color="secondary" display="block">
          Mỗi bản sao lưu là một file zip chụp toàn bộ dữ liệu của core —
          brand, sự kiện, văn phong, gói nghiên cứu, lớp gu, thư viện ảnh
          và bản nháp. Khôi phục luôn xem trước được trước khi ghi thật,
          và dữ liệu hiện tại luôn được tự sao lưu trước mỗi lần khôi
          phục.
        </Text>
      </VStack>
      {failed ? (
        <Banner
          status="error"
          title="Không đọc được danh sách sao lưu"
          description={res.error}
        />
      ) : (
        <BackupsPanel backups={res.backups} />
      )}
    </VStack>
  );
}
