import {Card} from '@astryxdesign/core/Card';
import {Heading, Text} from '@astryxdesign/core/Text';
import {VStack} from '@astryxdesign/core/Layout';
import {ManualBrandForm} from '@/components/setup/ManualBrandForm';
import {NewBrandForm} from '@/components/setup/NewBrandForm';

export const dynamic = 'force-dynamic';

/**
 * Brand mới — the admin's front door for a new client brand.
 * AI chuẩn bị toàn bộ (đọc site, nháp brand, nháp sự kiện, gói
 * nghiên cứu, đề xuất kho + persona); người chỉ quyết các mục
 * trong checklist hồ sơ. Không có gì đi vào cấu hình thật ở bước
 * này — duyệt vẫn từng mục một như mọi nơi khác trong admin.
 * Bên dưới là lối tạo THỦ CÔNG cho brand không có website
 * (CRUD-completion round): một nháp brand tối thiểu qua
 * save_brand_draft, cấu hình tiếp ở trang cấu hình brand.
 */
export default function NewBrandPage() {
  return (
    <VStack gap={4}>
      <VStack gap={1}>
        <Heading level={1}>Brand mới</Heading>
        <Text color="secondary" display="block">
          Nhập tên và website để chuẩn bị hồ sơ brand, sự kiện và các
          đề xuất từ nội dung website. Bạn xem lại và quyết định từng mục
          trước khi áp dụng.
        </Text>
      </VStack>
      <NewBrandForm />
      <Card padding={4}>
        <VStack gap={3}>
          <Heading level={2}>Tạo thủ công (không cần website)</Heading>
          <ManualBrandForm />
        </VStack>
      </Card>
    </VStack>
  );
}
