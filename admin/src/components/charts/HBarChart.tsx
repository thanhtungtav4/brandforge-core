'use client';

import {useState} from 'react';
import {useRouter} from 'next/navigation';
import {Text} from '@astryxdesign/core/Text';
import {VStack} from '@astryxdesign/core/Layout';
import {C} from './palette';

export interface HBarRow {
  key: string;
  label: string;
  /** null = no data — rendered as an honest empty row, never a
   * zero bar (zero would claim a measured 0). */
  value: number | null;
  note?: string;
  href?: string;
}

const W = 680;
const PLOT = 600;
const ROW_H = 30;

/**
 * Horizontal bars for one number per row (average quality per
 * brand, counts per category…). Hover/tap/focus reads the exact
 * value below; a row with an href navigates — href rows are
 * keyboard-operable (Tab + Enter/Space) and the focused/hovered
 * row is outlined so the focus is visible.
 */
export function HBarChart({
  rows,
  max = 100,
  format,
  decimals,
  nullNote = 'Chưa có dữ liệu — chưa bài nào của brand này có điểm chất lượng.',
}: {
  rows: HBarRow[];
  max?: number;
  format?: (v: number) => string;
  /** Serializable alternative to `format` for server components:
   * RSC cannot pass function props to this client component.
   * decimals={0} renders whole counts. */
  decimals?: number;
  /** Text for a null (no-data) row — worded per section by the
   * caller; the default is the average-quality section's. */
  nullNote?: string;
}) {
  const fmt =
    format ?? ((v: number) => v.toFixed(decimals ?? 1));
  const router = useRouter();
  const [active, setActive] = useState<HBarRow | null>(null);
  return (
    <VStack gap={1}>
      {rows.map(row => (
        <VStack key={row.key} gap={0}>
          <Text weight="semibold" display="block">
            {row.label}
            {row.value !== null && <> — {fmt(row.value)}</>}
            {row.note && (
              <Text type="supporting" color="secondary">
                {' '}
                · {row.note}
              </Text>
            )}
          </Text>
          {row.value === null ? (
            <Text type="supporting" color="secondary" display="block">
              {nullNote}
            </Text>
          ) : (
            <svg
              viewBox={`0 0 ${W} ${ROW_H}`}
              width="100%"
              role="img"
              aria-label={`${row.label}: ${fmt(row.value)}`}
             >
              <rect
                x={0}
                y={7}
                width={PLOT}
                height={16}
                rx={4}
                fill={C.track}
              />
              <rect
                x={0}
                y={7}
                width={Math.max((row.value / max) * PLOT, 6)}
                height={16}
                rx={4}
                fill={C.accent}
                stroke={active?.key === row.key ? C.text : 'none'}
                strokeWidth={active?.key === row.key ? 1.5 : 0}
              />
              <text
                x={PLOT + 12}
                y={20}
                fontSize={13}
                fontWeight={600}
                fill={C.text}>
                {fmt(row.value)}
              </text>
              <rect
                x={0}
                y={0}
                width={W}
                height={ROW_H}
                fill="transparent"
                cursor={row.href ? 'pointer' : 'default'}
                tabIndex={row.href ? 0 : undefined}
                role={row.href ? 'button' : undefined}
                aria-label={
                  row.href
                    ? `${row.label}: ${fmt(row.value)} — mở danh sách`
                    : undefined
                }
                onMouseEnter={() => setActive(row)}
                onMouseLeave={() => setActive(null)}
                onFocus={() => setActive(row)}
                onBlur={() => setActive(null)}
                onKeyDown={
                  row.href
                    ? e => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          router.push(row.href as string);
                        }
                      }
                    : undefined
                }
                onClick={() => {
                  setActive(row);
                  if (row.href) router.push(row.href);
                }}>
                <title>{`${row.label}: ${fmt(row.value)}`}</title>
              </rect>
            </svg>
          )}
        </VStack>
      ))}
      <Text type="supporting" color="secondary" display="block">
        {active && active.value !== null
          ? `${active.label}: ${fmt(active.value)}${active.note ? ` · ${active.note}` : ''}${active.href ? ' · bấm hoặc Enter để mở danh sách' : ''}`
          : 'Chạm/di chuột vào một thanh để xem số.'}
      </Text>
    </VStack>
  );
}
