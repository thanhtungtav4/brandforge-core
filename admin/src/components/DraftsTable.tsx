'use client';

import {Badge} from '@astryxdesign/core/Badge';
import {Text} from '@astryxdesign/core/Text';
import {Link} from '@astryxdesign/core/Link';
import {Table} from '@astryxdesign/core/Table';
import type {TableColumn} from '@astryxdesign/core/Table';
import type {DraftSummary} from '@/lib/core/tools';
import {
  DRAFT_STATUS_LABELS,
  DRAFT_STATUS_VARIANTS,
  formatDateTime,
} from '@/lib/labels';
import {DeleteDraftButton} from './DeleteDraftButton';

const columns: TableColumn<DraftSummary>[] = [
  {
    key: 'title',
    header: 'Bài viết',
    renderCell: row =>
      row.corrupt ? (
        <Text color="secondary">{row.draft_id} (file hỏng)</Text>
      ) : (
        <Link href={`/drafts/${row.draft_id}`}>
          {row.title || row.draft_id}
        </Link>
      ),
  },
  {key: 'brand_id', header: 'Brand'},
  {
    key: 'status',
    header: 'Trạng thái',
    renderCell: row => (
      <Badge
        // Status labels come from the shared map — it covers every
        // core status, including "drafting" (review L2: this table
        // used to fall back to the raw English status string).
        label={DRAFT_STATUS_LABELS[row.status] ?? row.status}
        variant={DRAFT_STATUS_VARIANTS[row.status] ?? 'neutral'}
      />
    ),
  },
  {
    key: 'updated',
    header: 'Cập nhật',
    renderCell: row => (
      <Text type="supporting" color="secondary">
        {formatDateTime(row.updated)}
      </Text>
    ),
  },
  {
    key: 'actions',
    header: '',
    renderCell: row =>
      row.corrupt ? null : (
        <DeleteDraftButton
          draftId={row.draft_id}
          title={row.title || row.draft_id}
          status={row.status}
          label="Xóa"
        />
      ),
  },
];

export function DraftsTable({drafts}: {drafts: DraftSummary[]}) {
  return (
    <Table
      data={drafts}
      columns={columns}
      idKey="draft_id"
      hasHover
      density="compact"
    />
  );
}
