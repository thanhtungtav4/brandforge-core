'use client';

import Link from 'next/link';
import {usePathname} from 'next/navigation';
import {AppShell} from '@astryxdesign/core/AppShell';
import {TopNav, TopNavHeading} from '@astryxdesign/core/TopNav';
import {
  SideNav,
  SideNavHeading,
  SideNavItem,
  SideNavSection,
} from '@astryxdesign/core/SideNav';
import {Text} from '@astryxdesign/core/Text';

const NAV = [
  {href: '/', label: 'Tổng quan', match: (p: string) => p === '/'},
  {
    href: '/drafts',
    label: 'Bản nháp',
    match: (p: string) => p.startsWith('/drafts'),
  },
  {
    href: '/corpora',
    label: 'Kho văn phong',
    match: (p: string) => p.startsWith('/corpora'),
  },
  {
    href: '/craft',
    label: 'Thư viện kỹ thuật',
    match: (p: string) => p.startsWith('/craft'),
  },
  {
    href: '/stats',
    label: 'Thống kê',
    match: (p: string) => p.startsWith('/stats'),
  },
  {href: '/settings', label: 'Cài đặt', match: (p: string) => p.startsWith('/settings') || p.startsWith('/backups')},
];

export function AppChrome({children}: {children: React.ReactNode}) {
  const pathname = usePathname() ?? '/';
  // /brands/new is its own nav item, not a pack page.
  const isPack =
    pathname.startsWith('/brands/') && pathname !== '/brands/new';

  return (
    <AppShell
      height="auto"
      contentPadding={4}
      topNav={
        <TopNav
          heading={
            <TopNavHeading heading="brandforge" headingHref="/" as={Link} />
          }
        />
      }
      sideNav={
        <SideNav
          collapsible
          header={
            <SideNavHeading
              heading="brandforge"
              subheading="Bảng điều khiển"
              headingHref="/"
            />
          }>
          <SideNavSection title="Làm việc">
            {NAV.map(item => (
              <SideNavItem
                key={item.href}
                label={item.label}
                href={item.href}
                as={Link}
                isSelected={item.match(pathname)}
              />
            ))}
            {pathname === '/brands/new' && (
              <SideNavItem label="Brand mới" href="/brands/new" as={Link} isSelected />
            )}
            {isPack && (
              <SideNavItem
                label={
                  pathname.endsWith('/images')
                    ? 'Thư viện ảnh'
                    : pathname.endsWith('/config')
                      ? 'Cấu hình brand'
                      : 'Gói nghiên cứu'
                }
                href={pathname}
                as={Link}
                isSelected
              />
            )}
          </SideNavSection>
          <SideNavSection title="Nguyên tắc">
            <Text type="supporting" color="secondary" display="block">
              Duyệt từng mục một — không có duyệt hàng loạt. Bài viết chỉ
              rời khỏi đây dưới dạng bản nháp WordPress, không bao giờ tự
              đăng.
            </Text>
          </SideNavSection>
        </SideNav>
      }>
      {children}
    </AppShell>
  );
}
