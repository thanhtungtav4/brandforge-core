'use client';

import {useState} from 'react';
import {useRouter} from 'next/navigation';
import {AlertDialog} from '@astryxdesign/core/AlertDialog';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Text} from '@astryxdesign/core/Text';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {ConfirmDeleteButton} from '@/components/ConfirmDeleteButton';
import {errorOf, postJson} from '@/lib/ui';

interface DeleteBrandPreview {
  blockers?: string[];
  needs_confirm?: boolean;
  would_delete?: {brand_draft: string};
}

/**
 * Vùng nguy hiểm (CRUD-completion round): the two brand-level
 * deletes, both guarded in the CORE — this panel only presents
 * the guards honestly.
 *
 * - WordPress target: removes the non-secret target record.
 *   The Application Password lives in the core's secrets store
 *   and is never touched — the dialog says so.
 * - Brand: a PREVIEW call first (confirm=false). While dependent
 *   stores exist the core lists them as blockers and refuses at
 *   any confirm level — the panel shows that list instead of a
 *   dialog. Only a clear preview opens the confirm dialog.
 *   Nothing is cascade-deleted, ever; moc-brew (the server
 *   default) is refused outright by the core.
 */
export function DangerZone({
  brandId,
  wpSiteUrl,
}: {
  brandId: string;
  wpSiteUrl: string | null;
}) {
  const router = useRouter();
  const [checking, setChecking] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [blockers, setBlockers] = useState<string[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const preview = async () => {
    setError(null);
    setBlockers(null);
    setChecking(true);
    try {
      const result = await postJson('/api/brands/delete', {
        brandId,
        confirm: false,
      });
      const previewResult = result as unknown as DeleteBrandPreview;
      if (Array.isArray(previewResult.blockers) &&
          previewResult.blockers.length > 0) {
        return setBlockers(previewResult.blockers);
      }
      const err = errorOf(result);
      if (err) return setError(err);
      if (previewResult.needs_confirm) setDialogOpen(true);
    } finally {
      setChecking(false);
    }
  };

  const doDelete = async () => {
    setError(null);
    setDeleting(true);
    try {
      const result = await postJson('/api/brands/delete', {
        brandId,
        confirm: true,
      });
      const err = errorOf(result);
      if (err) {
        setDialogOpen(false);
        return setError(err);
      }
      setDialogOpen(false);
      router.push('/');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <VStack gap={4}>
      <VStack gap={2}>
        <Text weight="semibold" display="block">
          Đích WordPress
        </Text>
        {wpSiteUrl ? (
          <>
            <Text color="secondary" display="block">
              Brand đang trỏ tới {wpSiteUrl}. Gỡ đích = xóa bản ghi
              cấu hình (site + username); mật khẩu ứng dụng nằm ở
              kho bí mật riêng của core và KHÔNG bị đụng tới.
            </Text>
            <ConfirmDeleteButton
              label="Gỡ đích WordPress"
              title="Gỡ đích WordPress của brand?"
              description={
                `Xóa bản ghi đích WordPress (${wpSiteUrl}) của brand này. ` +
                'Từ lúc gỡ, không xuất bản nháp nào lên site đó được nữa cho ' +
                'tới khi cấu hình lại. Mật khẩu ứng dụng KHÔNG bị xóa — nó ' +
                'nằm ngoài bản ghi này.'
              }
              actionLabel="Gỡ đích"
              path="/api/wordpress/target/delete"
              body={{brandId}}
            />
          </>
        ) : (
          <Text color="secondary" display="block">
            Brand chưa cấu hình đích WordPress — không có gì để gỡ.
          </Text>
        )}
      </VStack>

      <VStack gap={2}>
        <Text weight="semibold" display="block">
          Xóa brand
        </Text>
        <Text color="secondary" display="block">
          Xóa tài liệu nháp brand khỏi core. Core kiểm tra trước:
          còn kho dữ liệu phụ thuộc (bản nháp bài viết, gói nghiên
          cứu, gu, sự kiện, thư viện ảnh, đích WordPress) là bị chặn
          và liệt kê rõ — không có xóa dây chuyền. Brand mặc định
          của server (moc-brew) không xóa được.
        </Text>
        {blockers && (
          <Banner
            status="warning"
            title="Chưa xóa được — còn kho phụ thuộc"
            description={
              'Phải xử lý các mục sau trước: ' + blockers.join(' · ')
            }
          />
        )}
        {error && (
          <Banner status="error" title="Core từ chối" description={error} />
        )}
        <HStack gap={2}>
          <Button
            label={checking ? 'Đang kiểm tra…' : 'Kiểm tra & xóa brand…'}
            variant="destructive"
            size="sm"
            isLoading={checking}
            onClick={() => void preview()}
          />
        </HStack>
        <AlertDialog
          isOpen={dialogOpen}
          onOpenChange={v => setDialogOpen(v)}
          title="Xóa brand này?"
          description={
            `Core đã kiểm tra: brand “${brandId}” không còn kho phụ thuộc. ` +
            'Xóa vĩnh viễn tài liệu nháp brand — các lớp cấu hình khác ' +
            '(persona, style profile, hồ sơ chất lượng) là tài sản dùng ' +
            'chung, không bị xóa theo.'
          }
          actionLabel="Xóa brand"
          cancelLabel="Giữ lại"
          isActionLoading={deleting}
          onAction={doDelete}
        />
      </VStack>
    </VStack>
  );
}
