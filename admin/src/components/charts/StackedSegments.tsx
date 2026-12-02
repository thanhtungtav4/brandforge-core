'use client';

import {useState} from 'react';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Link} from '@astryxdesign/core/Link';
import {Text} from '@astryxdesign/core/Text';
import {ITEM_STATUS_LABELS} from '@/lib/labels';
import {C, PACK_STATUS_COLORS, PACK_STATUS_ORDER} from './palette';

export interface StackedBrandRow {
  brandId: string;
  name: string;
  byStatus: Record<string, number> | null;
  total: number;
}

interface Segment {
  status: string;
  value: number;
  x: number;
  w: number;
}

function segmentsOf(row: StackedBrandRow): Segment[] {
  if (!row.byStatus || row.total <= 0) return [];
  const present = PACK_STATUS_ORDER.filter(
    st => (row.byStatus?.[st] ?? 0) > 0,
  );
  return present.map((st, i) => {
    const before = present
      .slice(0, i)
      .reduce((a, x) => a + ((row.byStatus?.[x] ?? 0) / row.total) * 680, 0);
    const v = row.byStatus?.[st] ?? 0;
    return {status: st, value: v, x: before, w: (v / row.total) * 680};
  });
}

/**
 * Pack processing progress per brand as one stacked bar:
 * applied / approved / edited / proposed (pending) / rejected
 * segments, widths proportional to the real item counts from the
 * pack's own counts. Hover reads the exact segment count; the
 * brand name links to its pack page.
 */
export function StackedSegments({rows}: {rows: StackedBrandRow[]}) {
  const [active, setActive] = useState<string | null>(null);
  return (
    <VStack gap={3}>
      {rows.map(row => (
        <VStack key={row.brandId} gap={1}>
          <HStack gap={2} vAlign="center">
            <Link href={`/brands/${row.brandId}/pack`}>{row.name}</Link>
            <Text type="supporting" color="secondary">
              {row.byStatus === null
                ? 'chưa có gói nghiên cứu'
                : `${row.total} mục`}
            </Text>
          </HStack>
          {row.byStatus !== null && row.total > 0 && (
            <svg
              viewBox="0 0 680 26"
              width="100%"
              role="img"
              aria-label={`${row.name}: ${row.total} mục gói nghiên cứu`}
             >
              {segmentsOf(row).map(seg => (
                <rect
                  key={seg.status}
                  x={seg.x}
                  y={3}
                  width={Math.max(seg.w - 2, 2)}
                  height={20}
                  rx={4}
                  fill={PACK_STATUS_COLORS[seg.status] ?? C.neutral}
                  tabIndex={0}
                  onMouseEnter={() =>
                    setActive(
                      `${row.name} · ${ITEM_STATUS_LABELS[seg.status] ?? seg.status}: ${seg.value}/${row.total} mục`,
                    )
                  }
                  onMouseLeave={() => setActive(null)}
                  onFocus={() =>
                    setActive(
                      `${row.name} · ${ITEM_STATUS_LABELS[seg.status] ?? seg.status}: ${seg.value}/${row.total} mục`,
                    )
                  }
                  onBlur={() => setActive(null)}
                  onClick={() =>
                    setActive(
                      `${row.name} · ${ITEM_STATUS_LABELS[seg.status] ?? seg.status}: ${seg.value}/${row.total} mục`,
                    )
                  }>
                  <title>{`${ITEM_STATUS_LABELS[seg.status] ?? seg.status}: ${seg.value}`}</title>
                </rect>
              ))}
            </svg>
          )}
          {row.byStatus !== null && (
            <HStack gap={3} wrap="wrap">
              {PACK_STATUS_ORDER.filter(
                st => (row.byStatus?.[st] ?? 0) > 0,
              ).map(st => (
                <HStack key={st} gap={1} vAlign="center">
                  <svg width={10} height={10} aria-hidden>
                    <rect
                      width={10}
                      height={10}
                      rx={2.5}
                      fill={PACK_STATUS_COLORS[st] ?? C.neutral}
                    />
                  </svg>
                  <Text type="supporting">
                    {ITEM_STATUS_LABELS[st] ?? st}: {row.byStatus?.[st]}
                  </Text>
                </HStack>
              ))}
            </HStack>
          )}
        </VStack>
      ))}
      <Text type="supporting" color="secondary" display="block">
        {active ?? 'Chạm vào một đoạn để xem số mục theo trạng thái.'}
      </Text>
    </VStack>
  );
}
