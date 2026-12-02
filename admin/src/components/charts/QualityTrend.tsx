'use client';

import {useState} from 'react';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import {C, SERIES} from './palette';

export interface TrendPoint {
  value: number;
  /** When the gate ran (UTC ISO-8601) when the core stamped the
   * entry; null for legacy entries recorded before stamping. */
  ranAt: string | null;
}

export interface TrendSeries {
  key: string;
  label: string;
  points: TrendPoint[];
}

const W = 680;
const H = 190;
const PAD_L = 34;
const PAD_R = 12;
const PAD_T = 12;
const PAD_B = 24;

const timeFmt = new Intl.DateTimeFormat('vi-VN', {
  timeZone: 'Asia/Ho_Chi_Minh',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
  day: '2-digit',
  month: '2-digit',
});

function timeLabel(iso: string): string {
  return timeFmt.format(new Date(iso));
}

/**
 * Quality per draft across its final-gate runs. The core stamps
 * `ran_at` on NEW gate_history entries, so the chart has two
 * honest modes:
 * - TIME mode (at least one point in scope is stamped): the
 *   x-axis is the real run time (Asia/Saigon labels) and each
 *   draft's line connects its stamped runs. Unstamped legacy
 *   points cannot be placed on a time axis without inventing a
 *   time, so they are not drawn there — the footer counts them
 *   and the legend below still lists every score in run order.
 * - SEQUENCE mode (nothing stamped yet): the x-axis is the run
 *   sequence within each draft ("lần chạy cổng 1, 2, …"), exactly
 *   the pre-stamp presentation.
 */
export function QualityTrend({series}: {series: TrendSeries[]}) {
  const [active, setActive] = useState<{
    label: string;
    when: string;
    value: number;
  } | null>(null);
  const usable = series.filter(s => s.points.length > 0);
  if (usable.length === 0) {
    return (
      <Text color="secondary" display="block">
        Chưa có bài nào chạy cổng kèm báo cáo chất lượng.
      </Text>
    );
  }
  const timed = usable.some(s => s.points.some(p => p.ranAt !== null));
  const all = usable.flatMap(s => s.points.map(p => p.value));
  const maxRuns = Math.max(...usable.map(s => s.points.length));
  const yMin = Math.max(0, Math.floor(Math.min(...all) - 4));
  const yMax = 100;
  const py = (v: number) =>
    PAD_T + (1 - (v - yMin) / (yMax - yMin)) * (H - PAD_T - PAD_B);
  const gridVals = [yMin, Math.round((yMin + yMax) / 2), yMax];

  // X placement + axis ticks, per mode. A drawn point knows its
  // run number (sequence mode) and its ranAt (time mode).
  type Placed = {value: number; ranAt: string | null; run: number};
  let px = (p: Placed) =>
    PAD_L +
    (maxRuns <= 1 ? 0.5 : (p.run - 1) / (maxRuns - 1)) * (W - PAD_L - PAD_R);
  let ticks: Array<{x: number; label: string}> = Array.from(
    {length: maxRuns},
    (_, i) => ({
      x: PAD_L + (maxRuns <= 1 ? 0.5 : i / (maxRuns - 1)) * (W - PAD_L - PAD_R),
      label: `lần ${i + 1}`,
    }),
  );
  let unstampedCount = 0;
  if (timed) {
    const times = usable.flatMap(s =>
      s.points
        .filter(p => p.ranAt !== null)
        .map(p => Date.parse(p.ranAt as string)),
    );
    let tMin = Math.min(...times);
    let tMax = Math.max(...times);
    if (tMax <= tMin) {
      // A single stamped instant: give the axis a half-hour span
      // either side so the point sits mid-chart (a display span,
      // not a data claim).
      tMin -= 30 * 60 * 1000;
      tMax += 30 * 60 * 1000;
    }
    px = (p: Placed) => {
      const t = Date.parse(p.ranAt as string);
      return PAD_L + ((t - tMin) / (tMax - tMin)) * (W - PAD_L - PAD_R);
    };
    ticks = [tMin, (tMin + tMax) / 2, tMax].map(t => ({
      x: PAD_L + ((t - tMin) / (tMax - tMin)) * (W - PAD_L - PAD_R),
      label: timeFmt.format(new Date(t)),
    }));
    unstampedCount = usable.reduce(
      (a, s) => a + s.points.filter(p => p.ranAt === null).length,
      0,
    );
  }

  // Points actually drawn, per series: in time mode only the
  // stamped ones (in stored order); in sequence mode all of them.
  const drawn = usable.map(s =>
    s.points
      .map((p, i) => ({...p, run: i + 1}))
      .filter(p => !timed || p.ranAt !== null),
  );

  return (
    <VStack gap={1}>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        width="100%"
        role="img"
        aria-label={
          timed
            ? 'Điểm chất lượng theo thời gian chạy cổng của từng bài'
            : 'Điểm chất lượng theo lần chạy cổng của từng bài'
        }
       >
        {gridVals.map(v => (
          <g key={v}>
            <line
              x1={PAD_L}
              y1={py(v)}
              x2={W - PAD_R}
              y2={py(v)}
              stroke={C.border}
              strokeWidth={1}
              opacity={0.6}
            />
            <text
              x={PAD_L - 6}
              y={py(v) + 4}
              textAnchor="end"
              fontSize={10}
              fill={C.secondary}>
              {v}
            </text>
          </g>
        ))}
        {ticks.map((t, i) => (
          <text
            key={i}
            x={t.x}
            y={H - 6}
            textAnchor="middle"
            fontSize={10}
            fill={C.secondary}>
            {t.label}
          </text>
        ))}
        {usable.map((s, si) => {
          const color = SERIES[si % SERIES.length];
          const pts = drawn[si]
            .map(p => `${px(p)},${py(p.value)}`)
            .join(' ');
          return (
            <g key={s.key}>
              {drawn[si].length > 1 && (
                <polyline
                  points={pts}
                  fill="none"
                  stroke={color}
                  strokeWidth={2}
                />
              )}
              {drawn[si].map(p => {
                const when = timed
                  ? timeLabel(p.ranAt as string)
                  : `lần ${p.run}`;
                return (
                  <circle
                    key={p.run}
                    cx={px(p)}
                    cy={py(p.value)}
                    r={
                      active?.label === s.label && active.when === when
                        ? 6
                        : 4
                    }
                    fill={color}
                    stroke={C.card}
                    strokeWidth={1.5}
                    tabIndex={0}
                    onMouseEnter={() =>
                      setActive({label: s.label, when, value: p.value})
                    }
                    onMouseLeave={() => setActive(null)}
                    onFocus={() =>
                      setActive({label: s.label, when, value: p.value})
                    }
                    onBlur={() => setActive(null)}
                    onClick={() =>
                      setActive({label: s.label, when, value: p.value})
                    }>
                    <title>{`${s.label} · ${when}: ${p.value}`}</title>
                  </circle>
                );
              })}
            </g>
          );
        })}
      </svg>
      <Text type="supporting" color="secondary" display="block">
        {active
          ? `${active.label} · ${active.when}: ${active.value}`
          : timed
            ? unstampedCount > 0
              ? `Trục ngang là thời gian chạy cổng thật (giờ Việt Nam). ${unstampedCount} lần chạy cũ chưa có mốc thời gian nên không đặt lên trục này — điểm của chúng vẫn liệt kê bên dưới theo thứ tự chạy.`
              : 'Trục ngang là thời gian chạy cổng thật (giờ Việt Nam); mỗi đường là một bài.'
            : 'Mỗi đường là một bài, mỗi điểm là một lần chạy cổng của bài đó.'}
      </Text>
      <VStack gap={0.5}>
        {usable.map((s, si) => (
          <HStack key={s.key} gap={2} vAlign="center">
            <svg width={12} height={12} aria-hidden>
              <rect
                width={12}
                height={12}
                rx={3}
                fill={SERIES[si % SERIES.length]}
              />
            </svg>
            <Text type="supporting">
              {s.label} — {s.points.map(p => p.value.toFixed(1)).join(' → ')}
            </Text>
          </HStack>
        ))}
      </VStack>
    </VStack>
  );
}
