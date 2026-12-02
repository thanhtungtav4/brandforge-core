import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Layout, LayoutContent} from '@astryxdesign/core/Layout';
import {Heading, Text} from '@astryxdesign/core/Text';
import {VStack} from '@astryxdesign/core/Layout';
import {SettingsDirectory} from '@/components/config/SettingsDirectory';
import {listBrandStatuses} from '@/lib/core/brands';

export const dynamic = 'force-dynamic';

export default async function SettingsPage() {
  let brands: Awaited<ReturnType<typeof listBrandStatuses>> = [];
  let loadError: string | null = null;
  try {
    brands = await listBrandStatuses();
  } catch (error) {
    loadError = error instanceof Error ? error.message : 'Kiểm tra kết nối core rồi thử lại.';
  }
  if (loadError) {
    return <Layout height="auto" content={<LayoutContent padding={4}>
      <VStack gap={3}>
        <Heading level={1}>Cài đặt</Heading>
        <Banner status="error" title="Không tải được danh sách brand" description={loadError} />
        <Text color="secondary">Bạn vẫn có thể mở các tài nguyên hệ thống.</Text>
        <Button label="Mở trang sao lưu" href="/backups" variant="secondary" />
      </VStack>
    </LayoutContent>} />;
  }
  return <SettingsDirectory brands={brands.map(({brandId, name, simulated}) => ({brandId, name, simulated}))} />;
}
