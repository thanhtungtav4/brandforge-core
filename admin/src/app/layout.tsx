import type {Metadata} from 'next';
import './globals.css';
import {Providers} from './providers';
import {AppChrome} from '@/components/AppChrome';

export const metadata: Metadata = {
  title: 'brandforge — bảng điều khiển',
  description:
    'Lớp vỏ sản phẩm của brandforge-core: duyệt gói nghiên cứu, bản nháp, kho văn phong.',
};

export default function RootLayout({
  children,
}: Readonly<{children: React.ReactNode}>) {
  return (
    <html lang="vi">
      <body>
        <Providers>
          <AppChrome>{children}</AppChrome>
        </Providers>
      </body>
    </html>
  );
}
