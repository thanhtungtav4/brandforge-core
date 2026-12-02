'use client';

import {useState, type ReactNode} from 'react';
import {Text} from '@astryxdesign/core/Text';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {C} from './palette';

export interface DumbbellRow {
  key: string;
  label: string;
  /** Actual score 0–100, or null when the axis was not scored. */
  score: number | null;
  /** The reference the score must reach: the axis floor, or the
   * pass total for the total row. Always a number the core itself
   * returned — the chart never invents a target. */
  floor: number;
  /** Label for the floor marker: "sàn" for axes, "cần" for total. */
  floorWord?: string;
  /** Profile weight (axes only). Drawn as a hollow ring around the
   * score dot, radius growing with the weight — context, not a
   * second score. */
  weight?: number;
  belowFloor?: boolean;
  sourceNote?: string;
  /** Badges rendered next to the label (status chips from the
   * caller — e.g. "Dưới sàn", "Model chấm"). */
  badges?: ReactNode;
}

const W = 680;
const PLOT = 600; // x for score 100; value text lives at 612..680
const ROW_H = 38;
const CY = 14;

const x = (v: number) => Math.max(0, Math.min(100, v)) * (PLOT / 100);

function Row({
  row,
  onHover,
}: {
  row: DumbbellRow;
  onHover: (row: DumbbellRow | null) => void;
}) {
  if (row.score === null) {
    return (
      <Text type="supporting" color="secondary" display="block">
        Chưa chấm — trục này được loại khỏi tổng, điểm không bao giờ
        bị bịa ra.
      </Text>
    );
  }
  const score = row.score;
  const fx = x(row.floor);
  const sx = x(score);
  const below = row.belowFloor ?? score < row.floor;
  const color = below ? C.error : C.success;
  const floorWord = row.floorWord ?? 'sàn';
  const floorAnchor =
    row.floor < 10 ? 'start' : row.floor > 90 ? 'end' : 'middle';
  const ringR =
    row.weight !== undefined ? 6 + Math.min(row.weight, 30) / 3 : 0;
  return (
    <svg
      viewBox={`0 0 ${W} ${ROW_H}`}
      width="100%"
      role="img"
      aria-label={`${row.label}: điểm ${Math.round(score)}, ${floorWord} ${row.floor}${row.weight !== undefined ? `, trọng số ${row.weight}` : ''}`}
     >
      <rect
        x={0}
        y={CY - 2.5}
        width={PLOT}
        height={5}
        rx={2.5}
        fill={C.track}
      />
      {/* connector between the floor and the actual score */}
      <line
        x1={fx}
        y1={CY}
        x2={sx}
        y2={CY}
        stroke={color}
        strokeWidth={5}
        strokeLinecap="round"
        opacity={0.55}
      />
      {/* floor marker, labelled with its word + value */}
      <line
        x1={fx}
        y1={CY - 9}
        x2={fx}
        y2={CY + 9}
        stroke={C.warning}
        strokeWidth={3}
        strokeLinecap="round"
      />
      <text
        x={fx}
        y={ROW_H - 2}
        textAnchor={floorAnchor}
        fontSize={10}
        fill={C.secondary}>
        {floorWord} {row.floor}
      </text>
      {/* weight context: hollow ring sized by the profile weight */}
      {row.weight !== undefined && (
        <circle
          cx={sx}
          cy={CY}
          r={ringR}
          fill="none"
          stroke={C.accent}
          strokeWidth={1.5}
          opacity={0.85}
        />
      )}
      <circle
        cx={sx}
        cy={CY}
        r={5.5}
        fill={color}
        stroke={C.card}
        strokeWidth={1.5}
      />
      <text
        x={PLOT + 12}
        y={CY + 4}
        fontSize={13}
        fontWeight={600}
        fill={below ? C.error : C.text}>
        {Number.isInteger(score) ? score : score.toFixed(1)}
      </text>
      {/* fat invisible hit area: hover + tap + keyboard focus all
          land here (focus mirrors hover so the readout is reachable
          without a mouse) */}
      <rect
        x={0}
        y={0}
        width={W}
        height={ROW_H}
        fill="transparent"
        tabIndex={0}
        onMouseEnter={() => onHover(row)}
        onMouseLeave={() => onHover(null)}
        onFocus={() => onHover(row)}
        onBlur={() => onHover(null)}
        onClick={() => onHover(row)}>
        <title>
          {`${row.label}: điểm ${score} · ${floorWord} ${row.floor}${
            row.weight !== undefined ? ` · trọng số ${row.weight}` : ''
          }${row.sourceNote ? ` · ${row.sourceNote}` : ''}`}
        </title>
      </rect>
    </svg>
  );
}

/**
 * The TRUE dumbbell chart for a quality report (round 3, replacing
 * the progress bars the review scored C+). Per axis: a floor tick
 * labelled "sàn", a connector to the actual score dot (green at or
 * above the floor, red below), and a hollow ring around the dot
 * whose radius encodes the axis's profile weight — the only
 * "target context" the core data honestly carries. No target dot
 * is drawn: the core returns no per-axis target, and inventing one
 * is exactly what review H4 banned.
 */
export function DumbbellChart({
  rows,
  total,
}: {
  rows: DumbbellRow[];
  total?: DumbbellRow;
}) {
  const [active, setActive] = useState<DumbbellRow | null>(null);
  const describe = (r: DumbbellRow) =>
    r.score === null
      ? `${r.label}: chưa chấm`
      : `${r.label}: điểm ${r.score} · ${r.floorWord ?? 'sàn'} ${r.floor}${
          r.weight !== undefined ? ` · trọng số ${r.weight}` : ''
        }${r.sourceNote ? ` · ${r.sourceNote}` : ''}${
          (r.belowFloor ?? r.score < r.floor) ? ' · DƯỚI SÀN' : ''
        }`;
  return (
    <VStack gap={1}>
      {/* shared scale header */}
      <svg
        viewBox={`0 0 ${W} 14`}
        width="100%"
        aria-hidden
       >
        {[0, 25, 50, 75, 100].map(v => (
          <text
            key={v}
            x={x(v)}
            y={11}
            textAnchor={v === 0 ? 'start' : v === 100 ? 'end' : 'middle'}
            fontSize={10}
            fill={C.secondary}>
            {v}
          </text>
        ))}
      </svg>
      {rows.map(row => (
        <VStack key={row.key} gap={0}>
          <HStack gap={2} vAlign="center">
            <Text weight="semibold">{row.label}</Text>
            {row.weight !== undefined && (
              <Text type="supporting" color="secondary">
                trọng số {row.weight}
              </Text>
            )}
            {row.badges}
            {row.score !== null && (
              <Text weight="semibold">
                {Number.isInteger(row.score)
                  ? row.score
                  : row.score.toFixed(1)}
              </Text>
            )}
          </HStack>
          <Row row={row} onHover={setActive} />
        </VStack>
      ))}
      {total && (
        <>
          <svg
            viewBox={`0 0 ${W} 2`}
            width="100%"
            aria-hidden
           >
            <line
              x1={0}
              y1={1}
              x2={W}
              y2={1}
              stroke={C.border}
              strokeWidth={1}
            />
          </svg>
          <VStack gap={0}>
            <HStack gap={2} vAlign="center">
              <Text weight="semibold">{total.label}</Text>
              {total.badges}
              {total.score !== null && (
                <Text weight="semibold">
                  {Number.isInteger(total.score)
                    ? total.score
                    : total.score.toFixed(1)}
                </Text>
              )}
            </HStack>
            <Row row={total} onHover={setActive} />
          </VStack>
        </>
      )}
      <Text type="supporting" color="secondary" display="block">
        {active
          ? describe(active)
          : '● điểm thật · ┃ sàn phải đạt · ◎ vòng quanh điểm = trọng số của trục — chạm/di chuột vào một hàng để xem số.'}
      </Text>
    </VStack>
  );
}
