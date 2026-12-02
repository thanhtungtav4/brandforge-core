'use client';

import {useState} from 'react';
import {useRouter} from 'next/navigation';
import {AlertDialog} from '@astryxdesign/core/AlertDialog';
import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Text} from '@astryxdesign/core/Text';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import type {
  BackupEntry,
  ExportResult,
  RestoreReport,
} from '@/lib/core/tools';
import {formatBytes, formatDateTime} from '@/lib/labels';
import {errorOf, postJson} from '@/lib/ui';
import {ConfirmDeleteButton} from '@/components/ConfirmDeleteButton';

const PATH_PREVIEW_LIMIT = 8;

function PathList({paths}: {paths: string[]}) {
  const shown = paths.slice(0, PATH_PREVIEW_LIMIT);
  return (
    <VStack gap={0}>
      {shown.map(p => (
        <Text key={p} type="supporting" color="secondary" display="block">
          {p}
        </Text>
      ))}
      {paths.length > shown.length && (
        <Text type="supporting" color="secondary" display="block">
          … và {paths.length - shown.length} file nữa
        </Text>
      )}
    </VStack>
  );
}

function ReportGroup({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <VStack gap={1}>
      <Text type="supporting" weight="semibold" display="block">
        {title}
      </Text>
      {children}
    </VStack>
  );
}

/**
 * One restore report, rendered the same for the dry-run preview and
 * the real run — only the verbs change ("sẽ khôi phục" vs "đã khôi
 * phục"). Groups with nothing in them are not rendered.
 */
function RestoreReportView({
  report,
  mode,
}: {
  report: RestoreReport;
  mode: 'preview' | 'done';
}) {
  const verb = mode === 'preview' ? 'Sẽ khôi phục' : 'Đã khôi phục';
  return (
    <VStack gap={2}>
      <Banner
        status={
          report.refused.length > 0
            ? 'warning'
            : mode === 'preview'
              ? 'info'
              : 'success'
        }
        title={
          mode === 'preview'
            ? `Xem trước — chưa ghi gì: ${report.restored.length} file sẽ khôi phục, ` +
              `${report.skipped_needs_confirm.length} file khác biệt cần xác nhận, ` +
              `${report.skipped_identical.length} file giống hệt`
            : `Đã khôi phục ${report.restored.length} file · ` +
              `bỏ qua ${report.skipped_identical.length} file giống hệt · ` +
              `${report.refused.length} file bị từ chối`
        }
      />
      {mode === 'done' && report.pre_restore_backup && (
        <Text type="supporting" color="secondary" display="block">
          Bản an toàn trước khôi phục: {report.pre_restore_backup} — muốn
          quay lại trạng thái trước lúc này, khôi phục chính bản đó.
        </Text>
      )}
      {report.restored.length > 0 && (
        <ReportGroup title={`${verb} (${report.restored.length})`}>
          <PathList paths={report.restored} />
        </ReportGroup>
      )}
      {report.skipped_needs_confirm.length > 0 && (
        <ReportGroup
          title={`Khác biệt — chỉ ghi khi bấm Khôi phục (${report.skipped_needs_confirm.length})`}>
          <PathList paths={report.skipped_needs_confirm} />
        </ReportGroup>
      )}
      {report.refused.length > 0 && (
        <ReportGroup title={`Bị từ chối (${report.refused.length})`}>
          <VStack gap={0}>
            {report.refused.map(r => (
              <Text
                key={r.path}
                type="supporting"
                color="secondary"
                display="block">
                {r.path} — {r.reason}
              </Text>
            ))}
          </VStack>
        </ReportGroup>
      )}
    </VStack>
  );
}

function BackupRow({backup}: {backup: BackupEntry}) {
  const router = useRouter();
  const [dialogOpen, setDialogOpen] = useState(false);
  const [busy, setBusy] = useState<'preview' | 'restore' | null>(null);
  const [report, setReport] = useState<{
    data: RestoreReport;
    mode: 'preview' | 'done';
  } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const isPreRestore = backup.name.startsWith('pre-restore-');

  const run = async (mode: 'preview' | 'restore') => {
    setError(null);
    setBusy(mode);
    try {
      const result = await postJson('/api/backups/restore', {
        name: backup.name,
        dryRun: mode === 'preview',
        confirm: mode === 'restore',
      });
      const err = errorOf(result);
      if (err) {
        setDialogOpen(false);
        return setError(err);
      }
      setReport({
        data: result as unknown as RestoreReport,
        mode: mode === 'preview' ? 'preview' : 'done',
      });
      setDialogOpen(false);
      if (mode === 'restore') router.refresh();
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card padding={4}>
      <VStack gap={2}>
        <HStack gap={2} vAlign="center" wrap="wrap">
          <Text weight="semibold">{backup.name}</Text>
          {isPreRestore && (
            <Badge label="Trước khôi phục" variant="info" />
          )}
          {backup.corrupt && <Badge label="Hỏng" variant="error" />}
        </HStack>
        <Text type="supporting" color="secondary" display="block">
          {backup.corrupt
            ? 'Không đọc được manifest của bản này — không khôi phục được.'
            : `${formatDateTime(backup.created_at)} · ` +
              `${backup.total_files ?? '—'} file · ${formatBytes(backup.size)}`}
        </Text>
        {error && <Banner status="error" title="Lỗi" description={error} />}
        {report && (
          <RestoreReportView report={report.data} mode={report.mode} />
        )}
        {!backup.corrupt && (
          <HStack gap={2}>
            <Button
              label={busy === 'preview' ? 'Đang xem trước…' : 'Xem trước'}
              variant="secondary"
              size="sm"
              isLoading={busy === 'preview'}
              onClick={() => run('preview')}
            />
            <Button
              label="Khôi phục"
              variant="primary"
              size="sm"
              onClick={() => setDialogOpen(true)}
            />
          </HStack>
        )}
        <ConfirmDeleteButton
          label="Xóa bản sao lưu"
          title="Xóa bản sao lưu này?"
          description={
            `Xóa vĩnh viễn file “${backup.name}”` +
            (backup.size != null
              ? ` (${formatBytes(backup.size)})`
              : '') +
            ' khỏi thư mục sao lưu của core. Dữ liệu đang chạy KHÔNG bị ' +
            'đụng tới — chỉ mất khả năng khôi phục về thời điểm của bản này.'
          }
          actionLabel="Xóa bản sao lưu"
          path="/api/backups/delete"
          body={{name: backup.name}}
        />
      </VStack>
      <AlertDialog
        isOpen={dialogOpen}
        onOpenChange={v => setDialogOpen(v)}
        title="Khôi phục bản sao lưu này?"
        description={
          `Ghi dữ liệu từ “${backup.name}” vào kho dữ liệu hiện tại: ` +
          'file đang thiếu sẽ được tạo lại, file KHÁC BIỆT sẽ bị ghi đè ' +
          'bằng bản trong archive. Trước khi ghi, hệ thống tự sao lưu ' +
          'toàn bộ dữ liệu hiện tại thành một bản “trước khôi phục” ' +
          'riêng — khôi phục nhầm vẫn quay lại được.'
        }
        actionLabel="Khôi phục"
        cancelLabel="Chưa khôi phục"
        isActionLoading={busy === 'restore'}
        onAction={() => run('restore')}
      />
    </Card>
  );
}

/**
 * Sao lưu & khôi phục (gap #7): create a backup, list the archives,
 * preview a restore (the core's dry run — nothing is written), then
 * restore behind an explicit confirmation. The core validates the
 * archive and snapshots the present before writing; its errors
 * surface verbatim.
 */
export function BackupsPanel({backups}: {backups: BackupEntry[]}) {
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState<ExportResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  const create = async () => {
    setError(null);
    setCreated(null);
    setCreating(true);
    try {
      const result = await postJson('/api/backups/export', {});
      const err = errorOf(result);
      if (err) return setError(err);
      setCreated(result as unknown as ExportResult);
      router.refresh();
    } finally {
      setCreating(false);
    }
  };

  return (
    <VStack gap={4}>
      <VStack gap={2}>
        {error && <Banner status="error" title="Lỗi" description={error} />}
        {created && (
          <Banner
            status="success"
            title={`Đã tạo ${created.archive} — ${created.total_files} file, ${formatBytes(created.total_bytes)}`}
            description={
              created.excluded.length > 0
                ? `${created.excluded.length} file khớp mẫu thông tin đăng nhập đã bị loại khỏi bản sao lưu (chỉ ghi nhận, không lưu).`
                : undefined
            }
          />
        )}
        <HStack gap={2}>
          <Button
            label={creating ? 'Đang sao lưu…' : 'Tạo bản sao lưu'}
            variant="primary"
            size="sm"
            isLoading={creating}
            onClick={create}
          />
        </HStack>
      </VStack>
      {backups.length === 0 ? (
        <Text color="secondary" display="block">
          Chưa có bản sao lưu nào — tạo bản đầu tiên bằng nút trên.
        </Text>
      ) : (
        <VStack gap={3}>
          {backups.map(backup => (
            <BackupRow key={backup.name} backup={backup} />
          ))}
        </VStack>
      )}
    </VStack>
  );
}
