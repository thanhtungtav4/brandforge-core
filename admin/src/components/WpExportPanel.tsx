'use client';

import {useState} from 'react';
import {useRouter} from 'next/navigation';
import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Link} from '@astryxdesign/core/Link';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import type {
  ExportResult,
  SeoReadiness,
  SeoReadinessReason,
  WordpressTarget,
} from '@/lib/core/tools';
import {formatDateTime} from '@/lib/labels';
import {errorOf, postJson} from '@/lib/ui';
import {SeoReasonsList} from './seo/SeoReasons';

/** The draft's latest gate run, summarised by the page from the
 * draft's own gate_history — the export's F1 precondition state. */
export interface GateSummary {
  passed: boolean;
  pass: number;
  ranAt: string | null;
}

/**
 * The one delivery setting that changes an outcome: the brand's
 * WordPress target. Deliberately minimal — site URL + username
 * only. The Application Password is managed in brand settings;
 * this panel only shows whether one is configured.
 */
export function WpExportPanel({
  brandId,
  draftId,
  target,
  existingExport,
  gateSummary,
  seoReadiness,
  seoReadinessError,
}: {
  brandId: string;
  draftId: string;
  target: WordpressTarget | null;
  existingExport?: {wp_post_id: number; edit_link: string} | null;
  /** Latest gate state, shown BEFORE the export button (Codex
   * review 23 Nov — the preconditions used to be discoverable only
   * by clicking and reading the refusal). */
  gateSummary?: GateSummary | null;
  /** The page's already-fetched SEO readiness (only for drafts
   * WITH an SEO profile; undefined = no profile, nothing to show).
   * Reused, never re-fetched here. */
  seoReadiness?: SeoReadiness | null;
  seoReadinessError?: string | null;
}) {
  const router = useRouter();
  const [siteUrl, setSiteUrl] = useState('');
  const [username, setUsername] = useState('');
  const [editingTarget, setEditingTarget] = useState(false);
  const [result, setResult] = useState<ExportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [seoReasons, setSeoReasons] = useState<SeoReadinessReason[]>([]);
  const [savingTarget, setSavingTarget] = useState(false);
  const [exporting, setExporting] = useState(false);

  const saveTarget = async () => {
    setError(null);
    setSavingTarget(true);
    try {
      const res = await postJson('/api/wordpress/target', {
        brandId,
        siteUrl,
        username,
      });
      const err = errorOf(res);
      if (err) return setError(err);
      setEditingTarget(false);
      router.refresh();
    } finally {
      setSavingTarget(false);
    }
  };

  /** A saved target CAN be corrected (Codex review 23 Nov — the
   * panel used to render it read-only, so a typo'd site URL meant
   * leaving the UI). The core's set_wordpress_target overwrites the
   * stored target; the password still never appears here — only
   * whether one is configured for the (possibly new) site. */
  const startEditTarget = () => {
    setSiteUrl(target?.site_url ?? '');
    setUsername(target?.username ?? '');
    setError(null);
    setEditingTarget(true);
  };

  const targetForm = (
    <>
      <TextInput
        label="Địa chỉ site WordPress"
        placeholder="https://site-cua-khach.vn"
        value={siteUrl}
        onChange={v => setSiteUrl(v)}
      />
      <TextInput
        label="Tên đăng nhập WordPress"
        value={username}
        onChange={v => setUsername(v)}
      />
      <Text type="supporting" color="secondary" display="block">
        Đặt Application Password trong phần cài đặt WordPress của brand.
        Đổi sang site khác thì cần cập nhật mật khẩu cho site đó.
      </Text>
      {error && <Banner status="error" title="Lỗi" description={error} />}
      <HStack gap={2}>
        <Button
          label={savingTarget ? 'Đang lưu…' : 'Lưu đích WordPress'}
          variant="primary"
          size="sm"
          isLoading={savingTarget}
          isDisabled={!siteUrl.trim() || !username.trim()}
          clickAction={saveTarget}
        />
        {target && (
          <Button
            label="Hủy sửa"
            variant="ghost"
            size="sm"
            isDisabled={savingTarget}
            onClick={() => setEditingTarget(false)}
          />
        )}
      </HStack>
    </>
  );

  const runExport = async (force: boolean) => {
    setError(null);
    setSeoReasons([]);
    setExporting(true);
    try {
      const res = await postJson('/api/wordpress/export', {
        brandId,
        draftId,
        force,
      });
      const err = errorOf(res);
      if (err) {
        // An SEO draft that is not ready is refused by the core
        // with the full readiness reasons — surface them here, in
        // the same rendering the SEO panel uses.
        const refusal = res as unknown as {
          reason?: string;
          reasons?: SeoReadinessReason[];
        };
        if (
          refusal.reason === 'seo_not_ready' &&
          Array.isArray(refusal.reasons)
        ) {
          setSeoReasons(refusal.reasons);
        }
        return setError(err);
      }
      setResult(res as unknown as ExportResult);
      router.refresh();
    } finally {
      setExporting(false);
    }
  };

  if (!target) {
    return (
      <VStack gap={2}>
        <Text display="block">
          Brand này chưa có đích WordPress. Đặt đích một lần — các bài sau
          cứ thế xuất thành bản nháp.
        </Text>
        {targetForm}
      </VStack>
    );
  }

  return (
    <VStack gap={2}>
      <HStack gap={2} vAlign="center">
        <Text display="block">
          Đích: <Text weight="semibold">{target.site_url}</Text> · tài
          khoản {target.username}
        </Text>
        <Badge
          label={
            target.credentials_configured
              ? 'Đã có Application Password'
              : 'Chưa có Application Password'
          }
          variant={target.credentials_configured ? 'success' : 'warning'}
        />
        {!editingTarget && (
          <Button
            label="Đổi đích"
            variant="ghost"
            size="sm"
            onClick={startEditTarget}
          />
        )}
      </HStack>
      {editingTarget && targetForm}
      {existingExport && (
        <Text display="block">
          Đã xuất trước đây thành bài nháp #{existingExport.wp_post_id} —{' '}
          <Link href={existingExport.edit_link}>mở trong WP admin</Link>.
          Xuất lại sẽ bị từ chối trừ khi bạn chủ động xuất lại.
        </Text>
      )}
      {error && !editingTarget && (
        <Banner status="error" title="Lỗi" description={error} />
      )}
      {seoReasons.length > 0 && (
        <VStack gap={2}>
          <Text weight="semibold" display="block">
            Bài SEO chưa đủ điều kiện xuất — các lý do core trả về:
          </Text>
          <SeoReasonsList reasons={seoReasons} />
        </VStack>
      )}
      {result && (
        <Banner
          status="success"
          title={
            result.adopted_existing_post
              ? `Đã nhận lại bản nháp WordPress #${result.wp_post_id}`
              : `Đã tạo bản nháp WordPress #${result.wp_post_id}`
          }
          description={
            result.adopted_existing_post
              ? 'Bản nháp này đã được tạo từ lần xuất trước (kết nối bị mất giữa chừng) — hệ thống nhận lại bài cũ thay vì tạo trùng. Bài viết ở trạng thái NHÁP — khách xem lại rồi mới đăng.'
              : `Đã tải lên ${result.media_uploaded} ảnh. Bài viết ở trạng thái NHÁP — khách xem lại rồi mới đăng.`
          }>
          <Link href={result.edit_link}>Mở bản nháp trong WP admin</Link>
        </Banner>
      )}
      {/* Preconditions, visible BEFORE the click: the latest gate
          state (F1 — export needs a current pass on the content as
          it stands) and, for SEO drafts, the core's readiness
          verdict with its reasons. */}
      <VStack gap={1}>
        <Text weight="semibold" display="block">
          Điều kiện xuất
        </Text>
        {gateSummary ? (
          <Text display="block">
            Cổng cuối (lần {gateSummary.pass}
            {gateSummary.ranAt
              ? ` · ${formatDateTime(gateSummary.ranAt)}`
              : ''}
            ):{' '}
            {gateSummary.passed ? (
              <Text weight="semibold">ĐẠT</Text>
            ) : (
              <Text weight="semibold">CHƯA ĐẠT</Text>
            )}
            {' — '}
            {gateSummary.passed
              ? 'lưu ý: sửa nội dung sau lần chạy này thì phải chạy lại cổng trước khi xuất.'
              : 'cần chạy lại cổng và đạt trước khi xuất.'}
          </Text>
        ) : (
          <Text display="block">
            Cổng cuối: chưa chạy lần nào — xuất sẽ bị từ chối cho đến
            khi bài qua cổng.
          </Text>
        )}
        {seoReadinessError ? (
          <Text color="secondary" display="block">
            Không đọc được điều kiện SEO từ core: {seoReadinessError}
          </Text>
        ) : seoReadiness ? (
          seoReadiness.ready ? (
            <Text display="block">
              SEO 5 nguồn: <Text weight="semibold">đủ điều kiện xuất</Text>.
            </Text>
          ) : (
            <VStack gap={1}>
              <Text display="block">
                SEO 5 nguồn:{' '}
                <Text weight="semibold">chưa đủ điều kiện xuất</Text>:
              </Text>
              <SeoReasonsList reasons={seoReadiness.reasons} />
            </VStack>
          )
        ) : null}
      </VStack>
      <HStack gap={2}>
        <Button
          label={
            exporting
              ? 'Đang xuất…'
              : existingExport
                ? 'Xuất lại (tạo nháp mới)'
                : 'Xuất thành bản nháp'
          }
          variant="primary"
          size="sm"
          isLoading={exporting}
          isDisabled={!target.credentials_configured}
          clickAction={() => runExport(Boolean(existingExport))}
        />
      </HStack>
      {!target.credentials_configured && (
        <Text type="supporting" color="secondary" display="block">
          Cần đặt Application Password trong file bí mật của core trước
          khi xuất (xem README của app, mục WordPress).
        </Text>
      )}
    </VStack>
  );
}
