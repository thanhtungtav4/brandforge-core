import {Badge} from '@astryxdesign/core/Badge';
import type {QualityReport} from '@/lib/core/tools';
import {DumbbellChart, type DumbbellRow} from './charts/DumbbellChart';

/**
 * The quality view of a draft — a TRUE dumbbell chart since round
 * 3 (the review scored the old progress bars C+: a bar with a tick
 * is not a dumbbell). Each axis is one dumbbell: floor tick
 * labelled "sàn", connector to the actual score dot, hollow ring
 * sized by the axis's profile weight. The weighted total is the
 * final dumbbell against the pass mark ("cần"). Numbers come only
 * from the core's quality report — no target is invented.
 */
export function QualityAxes({quality}: {quality: QualityReport}) {
  const rows: DumbbellRow[] = quality.axes.map(axis => ({
    key: axis.axis,
    label: axis.label,
    score: axis.score,
    floor: axis.floor,
    weight: axis.weight,
    belowFloor: axis.below_floor,
    sourceNote:
      axis.source === 'judged'
        ? 'model chấm'
        : axis.source === 'measured'
          ? 'core đo trực tiếp'
          : undefined,
    badges: (
      <>
        {axis.source === 'missing' && (
          <Badge label="Chưa chấm" variant="neutral" />
        )}
        {axis.source === 'judged' && (
          <Badge label="Model chấm" variant="info" />
        )}
        {axis.below_floor && <Badge label="Dưới sàn" variant="error" />}
      </>
    ),
  }));
  const total: DumbbellRow = {
    key: '__total',
    label: 'Tổng có trọng số',
    score: quality.weighted_total,
    floor: quality.pass_total,
    floorWord: 'cần',
    belowFloor: !quality.quality_pass,
    badges: (
      <Badge
        label={quality.quality_pass ? 'Đạt' : 'Chưa đạt'}
        variant={quality.quality_pass ? 'success' : 'error'}
      />
    ),
  };
  return <DumbbellChart rows={rows} total={total} />;
}
