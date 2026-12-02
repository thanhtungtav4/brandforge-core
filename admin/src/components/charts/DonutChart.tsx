'use client';

import {useState} from 'react';
import {useRouter} from 'next/navigation';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import {C} from './palette';

export interface DonutSegment {
  key: string;
  label: string;
  value: number;
  color: string;
  href?: string;
}

const R = 70;
const CIRC = 2 * Math.PI * R;

/**
 * Donut for a small (≤4) set of categories. Segments are stroke
 * arcs on one circle; hover/tap/focus reads the exact count in the
 * line below, and a segment with an href navigates (to the drafts
 * list pre-filtered by that status) — href segments are
 * keyboard-operable (Tab + Enter/Space), with the focused segment
 * widening exactly like the hovered one. The centre carries the
 * total so the chart answers "bao nhiêu" without legend arithmetic.
 *
 * `unit` names what is being counted ("bản nháp", "bài nhập", …):
 * the centre label, aria text and readout line all use it. This
 * component used to hardcode draft wording, so the images section
 * announced "Tổng 12 bản nháp" for image slots (Codex review
 * 23 Nov) — every caller now passes its own unit. Sections
 * comparing MORE than ~4 categories use HBarChart instead (bars
 * compare lengths more honestly than arcs).
 */
export function DonutChart({
  segments,
  unit = 'bản nháp',
}: {
  segments: DonutSegment[];
  unit?: string;
}) {
  const router = useRouter();
  const [active, setActive] = useState<DonutSegment | null>(null);
  const total = segments.reduce((a, s) => a + s.value, 0);
  const anyHref = segments.some(s => s.href);
  const arcs = segments
    .filter(s => s.value > 0)
    .map((s, i, arr) => {
      const start = arr
        .slice(0, i)
        .reduce((a, x) => a + (total > 0 ? x.value / total : 0), 0);
      return {s, frac: total > 0 ? s.value / total : 0, start};
    });
  return (
    <VStack gap={2}>
      <HStack gap={4} vAlign="center" wrap="wrap">
        <svg
          viewBox="0 0 180 180"
          width={180}
          height={180}
          role="img"
          aria-label={`Tổng ${total} ${unit}`}
         >
          <circle cx={90} cy={90} r={R} fill="none" stroke={C.track} strokeWidth={22} />
          {arcs.map(({s, frac, start}) => (
            <circle
              key={s.key}
              cx={90}
              cy={90}
              r={R}
              fill="none"
              stroke={s.color}
              strokeWidth={active?.key === s.key ? 27 : 22}
              strokeDasharray={`${Math.max(frac * CIRC - 2, 0)} ${CIRC}`}
              strokeDashoffset={-start * CIRC}
              transform="rotate(-90 90 90)"
              cursor={s.href ? 'pointer' : 'default'}
              tabIndex={s.href ? 0 : undefined}
              role={s.href ? 'button' : undefined}
              aria-label={
                s.href ? `${s.label}: ${s.value} — mở danh sách` : undefined
              }
              onMouseEnter={() => setActive(s)}
              onMouseLeave={() => setActive(null)}
              onFocus={() => setActive(s)}
              onBlur={() => setActive(null)}
              onKeyDown={
                s.href
                  ? e => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        router.push(s.href as string);
                      }
                    }
                  : undefined
              }
              onClick={() => {
                setActive(s);
                if (s.href) router.push(s.href);
              }}>
              <title>{`${s.label}: ${s.value}`}</title>
            </circle>
          ))}
          <text
            x={90}
            y={86}
            textAnchor="middle"
            fontSize={30}
            fontWeight={700}
            fill={C.text}>
            {total}
          </text>
          <text
            x={90}
            y={108}
            textAnchor="middle"
            fontSize={12}
            fill={C.secondary}>
            {unit}
          </text>
        </svg>
        <VStack gap={1}>
          {segments.map(s => (
            <HStack key={s.key} gap={2} vAlign="center">
              <svg width={12} height={12} aria-hidden>
                <rect width={12} height={12} rx={3} fill={s.color} />
              </svg>
              <Text>
                {s.label}: {s.value}
                {total > 0 &&
                  ` (${Math.round((s.value / total) * 100)}%)`}
              </Text>
            </HStack>
          ))}
        </VStack>
      </HStack>
      <Text type="supporting" color="secondary" display="block">
        {active
          ? `${active.label}: ${active.value} ${unit}${
              total > 0
                ? ` — ${Math.round((active.value / total) * 100)}%`
                : ''
            }${active.href ? ' · bấm hoặc Enter để mở danh sách đã lọc' : ''}`
          : anyHref
            ? 'Chạm/di chuột vào một phần vòng để xem số · bấm hoặc dùng phím Tab + Enter để mở danh sách đã lọc.'
            : 'Chạm/di chuột vào một phần vòng để xem số.'}
      </Text>
    </VStack>
  );
}
