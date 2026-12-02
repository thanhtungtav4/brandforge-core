'use client';

import {useState} from 'react';
import {useRouter} from 'next/navigation';
import {AlertDialog} from '@astryxdesign/core/AlertDialog';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {VStack} from '@astryxdesign/core/Layout';
import {errorOf, postJson} from '@/lib/ui';

/**
 * Delete one draft (gap #9) — always behind an AlertDialog. An
 * APPROVED draft gets the stronger wording, and only then does
 * the UI send confirm=true, which is what the core requires for
 * approved drafts (approval is the owner's sign-off; deleting it
 * must be deliberate). After deletion: navigate to `redirectTo`
 * when given (draft detail), otherwise just refresh (list).
 */
export function DeleteDraftButton({
  draftId,
  title,
  status,
  redirectTo,
  label = 'Xóa bản nháp',
}: {
  draftId: string;
  title: string;
  status: string;
  redirectTo?: string;
  label?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const approved = status === 'approved';

  const doDelete = async () => {
    setError(null);
    setDeleting(true);
    try {
      const result = await postJson('/api/drafts/delete', {
        draftId,
        confirm: approved,
      });
      const err = errorOf(result);
      if (err) {
        setOpen(false);
        return setError(err);
      }
      setOpen(false);
      if (redirectTo) router.push(redirectTo);
      else router.refresh();
    } finally {
      setDeleting(false);
    }
  };

  return (
    <VStack gap={2}>
      {error && <Banner status="error" title="Lỗi" description={error} />}
      <Button
        label={label}
        variant="destructive"
        size="sm"
        onClick={() => setOpen(true)}
      />
      <AlertDialog
        isOpen={open}
        onOpenChange={v => setOpen(v)}
        title="Xóa bản nháp?"
        description={
          approved
            ? `“${title}” ĐÃ duyệt qua cổng — đây là bản chủ brand đã ký duyệt. Xóa vĩnh viễn khỏi core, không khôi phục được.`
            : `Xóa vĩnh viễn “${title}” khỏi core. Không khôi phục được.`
        }
        actionLabel="Xóa vĩnh viễn"
        cancelLabel="Giữ lại"
        isActionLoading={deleting}
        onAction={doDelete}
      />
    </VStack>
  );
}
