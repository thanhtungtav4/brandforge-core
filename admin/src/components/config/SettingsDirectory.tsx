'use client';

import {useState} from 'react';
import {Button} from '@astryxdesign/core/Button';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {useMediaQuery} from '@astryxdesign/core/hooks';
import {HStack, Layout, LayoutContent, LayoutPanel, VStack} from '@astryxdesign/core/Layout';
import {List, ListItem} from '@astryxdesign/core/List';
import {Heading, Text} from '@astryxdesign/core/Text';
import {IntegrationCredential} from './IntegrationCredential';

type Brand = {brandId: string; name: string; simulated: boolean};

export function SettingsDirectory({brands}: {brands: Brand[]}) {
  const [section, setSection] = useState<'brands' | 'system'>('brands');
  const isNarrow = useMediaQuery('(max-width: 768px)');
  const nav = <VStack gap={4}>
    <VStack gap={1}><Heading level={1}>Cài đặt</Heading><Text color="secondary">Thông tin brand và tài nguyên dùng chung.</Text></VStack>
    <List hasDividers edge="flush">
      <ListItem label="Theo brand" description="Giọng viết, facts, persona và chất lượng" isSelected={section === 'brands'} onClick={() => setSection('brands')} />
      <ListItem label="Hệ thống" description="Kho dùng chung và sao lưu" isSelected={section === 'system'} onClick={() => setSection('system')} />
    </List>
  </VStack>;
  const real = brands.filter(brand => !brand.simulated);
  const demo = brands.filter(brand => brand.simulated);
  return <Layout height="auto" start={isNarrow ? undefined : <LayoutPanel hasDivider padding={4} width={280}>{nav}</LayoutPanel>}
    content={<LayoutContent padding={4}>
      <VStack gap={6}>
        {isNarrow && nav}
        {section === 'brands' ? <VStack gap={4}>
          <VStack gap={1}><Text type="supporting" color="secondary">Cài đặt theo brand</Text><Heading level={2}>Chọn brand để cấu hình</Heading><Text color="secondary">Mỗi brand có giọng viết, dữ kiện, persona và các lựa chọn riêng.</Text></VStack>
          {real.length ? <List hasDividers edge="flush">{real.map(brand => <ListItem key={brand.brandId} label={brand.name} description="Mở giọng viết, persona, chất lượng và liên kết đến facts, ảnh, WordPress" href={`/brands/${encodeURIComponent(brand.brandId)}/config`} endContent={<Text color="secondary">Mở →</Text>} />)}</List> : <EmptyState title="Chưa có brand" description="Tạo brand đầu tiên để thiết lập thông tin và giọng viết." actions={<Button label="Thêm brand" href="/brands/new" variant="primary" />} />}
          {demo.length > 0 && <VStack gap={2}><Heading level={3}>Brand giả lập</Heading><List hasDividers edge="flush">{demo.map(brand => <ListItem key={brand.brandId} label={brand.name} description="Dữ liệu thử nghiệm" href={`/brands/${encodeURIComponent(brand.brandId)}/config`} />)}</List></VStack>}
          <HStack gap={2}><Button label="Thêm brand" href="/brands/new" variant="secondary" /></HStack>
        </VStack> : <VStack gap={4}>
          <VStack gap={1}><Text type="supporting" color="secondary">Cài đặt hệ thống</Text><Heading level={2}>Tài nguyên dùng chung</Heading><Text color="secondary">Quản lý dữ liệu và tài nguyên có thể dùng cho nhiều brand.</Text></VStack>
          <VStack gap={2}><Heading level={3}>Tìm kiếm Google</Heading><Text color="secondary">Kết nối SerpApi để tự động thu thập kết quả tìm kiếm. Mỗi lượt tìm sử dụng hạn mức tài khoản.</Text><IntegrationCredential kind="serpapi" /></VStack>
          <List hasDividers edge="flush">
            <ListItem label="Kho văn phong" description="Tạo và đăng ký kho, chọn kho cho từng brand" href="/corpora" />
            <ListItem label="Thư viện kỹ thuật" description="Xem thẻ kỹ thuật viết và từ vựng" href="/craft" />
            <ListItem label="Sao lưu và khôi phục" description="Tạo, xem và khôi phục bản sao dữ liệu" href="/backups" />
            <ListItem label="Thống kê" description="Xem chất lượng, nghiên cứu, hình ảnh và hoạt động" href="/stats" />
          </List>
        </VStack>}
      </VStack>
    </LayoutContent>} />;
}
