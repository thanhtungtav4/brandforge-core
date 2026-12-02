'use client';

import {useState} from 'react';
import {useRouter} from 'next/navigation';
import {AlertDialog} from '@astryxdesign/core/AlertDialog';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {VStack} from '@astryxdesign/core/Layout';
import {errorOf, postJson} from '@/lib/ui';

/**
 * The house delete affordance (DeleteDraftButton's shape,
 * generalised for the CRUD-completion round): a destructive
 * button, an AlertDialog that spells out the consequences, and
 * only then a POST with confirm=true — the core's delete tools
 * all require it for the destructive step. Core refusals
 * (guards, references, blockers) surface verbatim in an error
 * banner; nothing is hidden or retried. After success: navigate
 * to `redirectTo` when given, otherwise refresh in place.
 */
export function ConfirmDeleteButton({
  label,
  title,
  description,
  actionLabel = 'Xóa vĩnh viễn',
  path,
  body,
  redirectTo,
  onDone,
}: {
  label: string;
  title: string;
  description: string;
  actionLabel?: string;
  path: string;
  body: Record<string, unknown>;
  redirectTo?: string;
  onDone?: () => void;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const doDelete = async () => {
    setError(null);
    setBusy(true);
    try {
      const result = await postJson(path, {...body, confirm: true});
      const err = errorOf(result);
      if (err) {
        setOpen(false);
        return setError(err);
      }
      setOpen(false);
      if (onDone) onDone();
      else if (redirectTo) router.push(redirectTo);
      else router.refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <VStack gap={2}>
      {error && <Banner status="error" title="Core từ chối" description={error} />}
      <Button
        label={label}
        variant="destructive"
        size="sm"
        onClick={() => setOpen(true)}
      />
      <AlertDialog
        isOpen={open}
        onOpenChange={v => setOpen(v)}
        title={title}
        description={description}
        actionLabel={actionLabel}
        cancelLabel="Giữ lại"
        isActionLoading={busy}
        onAction={doDelete}
      />
    </VStack>
  );
}
