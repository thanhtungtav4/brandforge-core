import 'server-only';

import {listBrandStatuses, type BrandStatus} from './brands';
import {
  getDraft,
  getPack,
  isCoreError,
  listDrafts,
  type DraftSummary,
} from './tools';

/**
 * Read-only statistics over the core's existing tool outputs
 * (round 3 — no new core tools). Every number here is an aggregate
 * of list_drafts + get_draft gate history + get_pack counts +
 * get_taste_status, computed in the app.
 *
 * Scope: REAL brands only. Simulated brands (the Mộc Brew testbed)
 * are excluded from every aggregate, matching the drafts list's
 * default view — otherwise ~100 test drafts would drown the ~9
 * real ones.
 *
 * Definitions (kept boring on purpose):
 * - Gate pass rate: of the drafts that have run the final gate at
 *   least once, the share whose LATEST gate run passed.
 * - Average quality: the mean of each draft's latest-RUN quality
 *   weighted_total. Only a draft whose LATEST gate run carried a
 *   quality report counts (fix round F5: an earlier run's score is
 *   never presented as the latest — the series below still shows
 *   those older points as history).
 * - Quality series: per draft, the weighted_total of every gate
 *   run that carried a quality report, in stored order. Each point
 *   also carries the run's `ran_at` when the core stamped it (the
 *   core stamps NEW gate entries; legacy entries have none). The
 *   trend chart plots stamped points against real time and keeps
 *   the run sequence ("lần chạy cổng") when nothing in scope is
 *   stamped — a time is never invented for an unstamped run.
 */

export interface BrandStats {
  brandId: string;
  name: string;
  draftsTotal: number;
  statusCounts: Record<string, number>;
  gatedDrafts: number;
  latestPassed: number;
  avgQuality: number | null;
  qualityCount: number;
  qualitySeries: Array<{
    draftId: string;
    title: string;
    points: Array<{value: number; ranAt: string | null}>;
  }>;
  wpExports: number;
  packByStatus: Record<string, number> | null;
  packTotal: number;
  taste: {
    pending: number;
    approvedUnchanged: number;
    edited: number;
    verdicted: number;
    hasProfile: boolean;
  } | null;
}

export interface Stats {
  /** Set when the load-bearing core reads failed (a structured
   * core error from list_drafts, or a transport throw): the
   * aggregates below are then EMPTY BECAUSE OF THE FAILURE, and
   * the page must show an error note instead of presenting the
   * zeros as a genuine empty state (Codex review 23 Nov). */
  loadError: string | null;
  brands: BrandStats[];
  totals: {
    drafts: number;
    statusCounts: Record<string, number>;
    gatedDrafts: number;
    latestPassed: number;
    passRate: number | null;
    avgQuality: number | null;
    qualityCount: number;
    wpExports: number;
    tasteVerdicted: number;
    tastePending: number;
  };
}

export async function getStats(): Promise<Stats> {
  let loadError: string | null = null;
  let statuses: BrandStatus[] = [];
  let drafts: DraftSummary[] = [];
  try {
    const [s, draftsRes] = await Promise.all([
      listBrandStatuses(),
      listDrafts(),
    ]);
    statuses = s;
    if (isCoreError(draftsRes)) loadError = draftsRes.error;
    else drafts = draftsRes.drafts;
  } catch (err) {
    loadError = err instanceof Error ? err.message : String(err);
  }
  const realBrands = statuses.filter(b => !b.simulated);
  const realIds = new Set(realBrands.map(b => b.brandId));
  const realDrafts = drafts.filter(
    d => realIds.has(d.brand_id) && !d.corrupt,
  );

  // Full reads only for real drafts (a handful) — gate history and
  // the WordPress export record live on the draft, not the summary.
  const full = await Promise.all(
    realDrafts.map(async summary => {
      const draft = await getDraft(summary.draft_id);
      return {summary, draft: isCoreError(draft) ? null : draft};
    }),
  );

  const brands: BrandStats[] = await Promise.all(
    realBrands.map(async brand => {
      const mine = full.filter(f => f.summary.brand_id === brand.brandId);
      const statusCounts: Record<string, number> = {};
      let gatedDrafts = 0;
      let latestPassed = 0;
      let wpExports = 0;
      const latestQualities: number[] = [];
      const qualitySeries: BrandStats['qualitySeries'] = [];
      for (const {summary, draft} of mine) {
        statusCounts[summary.status] =
          (statusCounts[summary.status] ?? 0) + 1;
        if (draft?.wordpress_export) wpExports += 1;
        const history = draft?.gate_history ?? [];
        if (history.length > 0) {
          gatedDrafts += 1;
          if (history[history.length - 1].passed) latestPassed += 1;
        }
        const points = history.flatMap(e => {
          const v = e.quality?.weighted_total;
          if (typeof v !== 'number') return [];
          return [
            {
              value: v,
              ranAt: typeof e.ran_at === 'string' ? e.ran_at : null,
            },
          ];
        });
        if (points.length > 0) {
          qualitySeries.push({
            draftId: summary.draft_id,
            title: summary.title || summary.draft_id,
            points,
          });
        }
        // F5: "latest quality" is the LATEST RUN's score, and only
        // when that run carried one. A draft whose newest run has
        // no quality report contributes NO latest score — falling
        // back to an older run's score would present a stale number
        // as current.
        const latestQuality =
          history.length > 0
            ? history[history.length - 1].quality?.weighted_total
            : undefined;
        if (typeof latestQuality === 'number') {
          latestQualities.push(latestQuality);
        }
      }
      const pack = await getPack(brand.brandId);
      const taste = brand.taste
        ? {
            pending: brand.taste.counts.pending,
            approvedUnchanged: brand.taste.counts.approved_unchanged,
            edited: brand.taste.counts.edited,
            verdicted:
              brand.taste.counts.approved_unchanged +
              brand.taste.counts.edited,
            hasProfile: Boolean(brand.taste.taste_profile),
          }
        : null;
      return {
        brandId: brand.brandId,
        name: brand.name,
        draftsTotal: mine.length,
        statusCounts,
        gatedDrafts,
        latestPassed,
        avgQuality:
          latestQualities.length > 0
            ? latestQualities.reduce((a, b) => a + b, 0) /
              latestQualities.length
            : null,
        qualityCount: latestQualities.length,
        qualitySeries,
        wpExports,
        packByStatus: isCoreError(pack) ? null : pack.counts.by_status,
        packTotal: isCoreError(pack) ? 0 : pack.counts.items_total,
        taste,
      };
    }),
  );

  const statusCounts: Record<string, number> = {};
  for (const b of brands) {
    for (const [k, v] of Object.entries(b.statusCounts)) {
      statusCounts[k] = (statusCounts[k] ?? 0) + v;
    }
  }
  const gatedDrafts = brands.reduce((a, b) => a + b.gatedDrafts, 0);
  const latestPassed = brands.reduce((a, b) => a + b.latestPassed, 0);
  // Totals average = the brand-weighted mean of the per-brand
  // latest-run scores (F5): Σ(avg_b × count_b) / Σ count_b, so the
  // totals always agree with the brand rows. (Deriving it from the
  // quality SERIES would reintroduce the stale fallback — the
  // series keeps drafts whose latest run has no score.)
  const qualityCount = brands.reduce((a, b) => a + b.qualityCount, 0);
  const qualitySum = brands.reduce(
    (a, b) => a + (b.avgQuality ?? 0) * b.qualityCount,
    0,
  );
  return {
    loadError,
    brands,
    totals: {
      drafts: brands.reduce((a, b) => a + b.draftsTotal, 0),
      statusCounts,
      gatedDrafts,
      latestPassed,
      passRate: gatedDrafts > 0 ? (latestPassed / gatedDrafts) * 100 : null,
      avgQuality: qualityCount > 0 ? qualitySum / qualityCount : null,
      qualityCount,
      wpExports: brands.reduce((a, b) => a + b.wpExports, 0),
      tasteVerdicted: brands.reduce((a, b) => a + (b.taste?.verdicted ?? 0), 0),
      tastePending: brands.reduce((a, b) => a + (b.taste?.pending ?? 0), 0),
    },
  };
}
