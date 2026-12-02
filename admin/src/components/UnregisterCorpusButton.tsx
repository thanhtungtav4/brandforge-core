'use client';

import {ConfirmDeleteButton} from '@/components/ConfirmDeleteButton';

/**
 * Unregister one corpus (CRUD-completion round), shared by the
 * /corpora list cards and the corpus detail page. The core
 * refuses while any brand's corpus choice still points at the
 * corpus — the refusal names the brands and surfaces verbatim.
 * The style profile the corpus feeds is NOT deleted (the dialog
 * says so, and the core's result confirms it). `redirectTo`
 * sends the detail page back to the list after success; the
 * list just refreshes.
 */
export function UnregisterCorpusButton({
  corpusId,
  title,
  redirectTo,
}: {
  corpusId: string;
  title: string;
  redirectTo?: string;
}) {
  return (
    <ConfirmDeleteButton
      label="Hủy đăng ký kho"
      title="Hủy đăng ký kho văn phong?"
      description={
        `Gỡ “${title}” (${corpusId}) khỏi sổ đăng ký kho của hệ thống. ` +
        'Style profile mà kho này nuôi KHÔNG bị xóa — chỉ mục đăng ký mất. ' +
        'Core sẽ TỪ CHỐI nếu vẫn còn brand đang chọn kho này — phải gỡ ' +
        'lựa chọn của brand trước.'
      }
      actionLabel="Hủy đăng ký"
      path="/api/corpora/unregister"
      body={{corpusId}}
      redirectTo={redirectTo}
    />
  );
}
