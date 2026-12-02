'use client';

import {Badge} from '@astryxdesign/core/Badge';
import {Table} from '@astryxdesign/core/Table';
import type {TableColumn} from '@astryxdesign/core/Table';
import type {GateHistoryEntry} from '@/lib/core/tools';

const historyColumns: TableColumn<GateHistoryEntry>[] = [
  {key: 'pass', header: 'Lượt'},
  {
    key: 'passed',
    header: 'Kết quả',
    renderCell: row => (
      <Badge
        label={row.passed ? 'ĐẠT' : 'CHƯA ĐẠT'}
        variant={row.passed ? 'success' : 'error'}
      />
    ),
  },
  {
    key: 'quality',
    header: 'Tổng 7 trục',
    renderCell: row =>
      row.quality ? row.quality.weighted_total.toFixed(1) : '—',
  },
  {key: 'brand_score', header: 'Brand'},
  {
    key: 'craft_score',
    header: 'Craft',
    renderCell: row => row.craft_score ?? '—',
  },
  {key: 'brand_violations', header: 'Vi phạm brand'},
  {key: 'fact_issues', header: 'Lỗi sự kiện'},
];

export function GateHistoryTable({entries}: {entries: GateHistoryEntry[]}) {
  return (
    <Table
      data={entries}
      columns={historyColumns}
      idKey="pass"
      density="compact"
    />
  );
}
