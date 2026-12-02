'use client';

import {Text} from '@astryxdesign/core/Text';
import {HStack} from '@astryxdesign/core/Layout';
import {C} from './palette';

export interface RadarSeries {
  name: string;
  /** One value per axis, same order as `axes`. */
  values: number[];
  color: string;
}

/**
 * Small radar "fingerprint" chart (display only) — the settled
 * design keeps the spider chart as a profile fingerprint, never
 * as the control. Values are whatever the caller read from the
 * core (e.g. a Quality Profile's weights, with its floors as the
 * second series); the chart invents nothing.
 */
export function RadarChart({
  axes,
  series,
  max = 100,
  size = 240,
}: {
  axes: string[];
  series: RadarSeries[];
  max?: number;
  size?: number;
}) {
  const cx = size / 2;
  const cy = size / 2;
  const r = size / 2 - 34;
  const n = axes.length;
  const point = (i: number, v: number) => {
    const angle = (Math.PI * 2 * i) / n - Math.PI / 2;
    const rad = (Math.max(0, Math.min(max, v)) / max) * r;
    return [cx + rad * Math.cos(angle), cy + rad * Math.sin(angle)] as const;
  };
  const ring = (frac: number) =>
    axes
      .map((_, i) => {
        const angle = (Math.PI * 2 * i) / n - Math.PI / 2;
        return `${cx + r * frac * Math.cos(angle)},${cy + r * frac * Math.sin(angle)}`;
      })
      .join(' ');

  return (
    <figure style={{margin: 0}}>
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        role="img"
        aria-label={series.map(s => s.name).join(' · ')}>
        {[0.25, 0.5, 0.75, 1].map(frac => (
          <polygon
            key={frac}
            points={ring(frac)}
            fill="none"
            stroke={C.border}
            strokeWidth={frac === 1 ? 1.2 : 0.6}
          />
        ))}
        {axes.map((label, i) => {
          const [x1, y1] = point(i, max);
          const [lx, ly] = point(i, max * 1.18);
          return (
            <g key={label}>
              <line x1={cx} y1={cy} x2={x1} y2={y1} stroke={C.border} strokeWidth={0.6} />
              <text
                x={lx}
                y={ly}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize={10}
                fill={C.secondary}>
                {label}
              </text>
            </g>
          );
        })}
        {series.map(s => (
          <polygon
            key={s.name}
            points={s.values.map((v, i) => point(i, v).join(',')).join(' ')}
            fill={s.color}
            fillOpacity={0.16}
            stroke={s.color}
            strokeWidth={1.6}
          />
        ))}
        {series.map(s =>
          s.values.map((v, i) => {
            const [x, y] = point(i, v);
            return (
              <circle key={`${s.name}-${i}`} cx={x} cy={y} r={2.4} fill={s.color} />
            );
          }),
        )}
      </svg>
      <figcaption>
        <HStack gap={3}>
          {series.map(s => (
            <Text key={s.name} type="supporting" color="secondary">
              <span style={{color: s.color}}>●</span> {s.name}
            </Text>
          ))}
        </HStack>
      </figcaption>
    </figure>
  );
}
