import 'server-only';

import {listBrandStatuses, type BrandStatus} from './brands';
import {
  getDraft,
  getPack,
  getSeoProfile,
  isCoreError,
  listDrafts,
  listLibraryImages,
  listTasteEntries,
  type Draft,
  type DraftSummary,
  type SeoProfile,
} from './tools';

/**
 * Round 11 section stats for /stats: SEO 5-source progress, image
 * status, WordPress import/rewrite status, and the activity feed.
 * Everything here is composed in the app from EXISTING core tool
 * outputs — no new core tools, no new core store. Scope matches
 * stats.ts: real brands only (the simulated testbed is excluded).
 *
 * Composition caveats (honest by construction):
 * - There is no "list SEO profiles" tool, so SEO stats call
 *   get_seo_profile once per real draft and keep the ones that
 *   resolve; drafts without a profile return the core's structured
 *   error and are skipped.
 * - Image slot categories are derived from the stored draft image
 *   entries (origin.kind / from_library / source) — the same shape
 *   the draft page renders — because get_image_manifest's entries
 *   do not carry provenance.
 * - The activity feed contains ONLY events whose timestamp the
 *   core actually stored (imports, audits, exports, vision checks,
 *   taste verdicts, pack decisions, SEO milestones, each draft's
 *   `updated` stamp from list_drafts, and gate runs). Gate runs
 *   join the feed only when their gate_history entry carries the
 *   core's `ran_at` stamp — the core stamps NEW entries; legacy
 *   unstamped runs can never appear here (no invented times).
 */

interface RealDraft {
  summary: DraftSummary;
  draft: Draft | null;
  brand: BrandStatus;
}

async function loadRealDrafts(): Promise<{
  brands: BrandStatus[];
  real: RealDraft[];
  /** Same contract as stats.ts: when the load-bearing reads fail
   * (core error from list_drafts, or a transport throw), sections
   * surface this instead of a fake empty state. */
  loadError: string | null;
}> {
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
  const brands = statuses.filter(b => !b.simulated);
  const byId = new Map(brands.map(b => [b.brandId, b]));
  const mine = drafts.filter(d => byId.has(d.brand_id) && !d.corrupt);
  const real = await Promise.all(
    mine.map(async summary => {
      const draft = await getDraft(summary.draft_id);
      return {
        summary,
        draft: isCoreError(draft) ? null : draft,
        brand: byId.get(summary.brand_id)!,
      };
    }),
  );
  return {brands, real, loadError};
}

const validTime = (iso: string | null | undefined): number | null => {
  if (!iso) return null;
  const t = Date.parse(iso);
  return Number.isNaN(t) ? null : t;
};

/* ---------------- SEO 5-source ---------------- */

export interface SeoSectionStats {
  loadError: string | null;
  profiles: Array<{
    draftId: string;
    title: string;
    brandId: string;
    keyword: string;
    state: string;
    readCount: number;
    fullReadCount: number;
    required: number;
  }>;
  stateCounts: Record<string, number>;
  totalRead: number;
  totalFullRead: number;
  totalRequired: number;
}

export async function getSeoSectionStats(): Promise<SeoSectionStats> {
  const {real, loadError} = await loadRealDrafts();
  const found = await Promise.all(
    real.map(async ({summary, brand}) => {
      const res = await getSeoProfile(summary.draft_id);
      if (isCoreError(res)) return null;
      const p: SeoProfile = res;
      return {
        draftId: summary.draft_id,
        title: summary.title || summary.draft_id,
        brandId: brand.brandId,
        keyword: p.keyword,
        state: p.state,
        readCount: p.sufficiency.read_count,
        fullReadCount: p.sufficiency.full_read_count,
        required: p.sufficiency.required_sources,
      };
    }),
  );
  const profiles = found.filter((x): x is NonNullable<typeof x> => x !== null);
  const stateCounts: Record<string, number> = {};
  for (const p of profiles) {
    stateCounts[p.state] = (stateCounts[p.state] ?? 0) + 1;
  }
  return {
    loadError,
    profiles,
    stateCounts,
    totalRead: profiles.reduce((a, p) => a + p.readCount, 0),
    totalFullRead: profiles.reduce((a, p) => a + p.fullReadCount, 0),
    totalRequired: profiles.reduce((a, p) => a + p.required, 0),
  };
}

/* ---------------- Images ---------------- */

export type SlotCategory =
  | 'library'
  | 'searched'
  | 'generated'
  | 'existing_wp'
  | 'client'
  | 'needs_generation';

/** Bucket one plan slot from its stored entry. Precedence follows
 * the core's own provenance: a searched candidate keeps its origin
 * even though set_image stored it; a library fulfilment is marked
 * by from_library; existing_wp is the import pre-fulfilment; a bare
 * ai entry is a generation. No entry at all = not yet fulfilled. */
export function slotCategory(
  entry: {source?: string; from_library?: string | null; origin?: {kind?: string} | null} | undefined,
): SlotCategory {
  if (!entry) return 'needs_generation';
  const kind = entry.origin?.kind;
  if (kind === 'searched' || kind === 'searched_edited') return 'searched';
  if (entry.from_library) return 'library';
  if (kind === 'generated') return 'generated';
  if (entry.source === 'existing_wp') return 'existing_wp';
  if (entry.source === 'ai') return 'generated';
  if (entry.source === 'client') return 'client';
  return 'needs_generation';
}

export interface ImageSectionStats {
  loadError: string | null;
  slotCounts: Record<SlotCategory, number>;
  slotsTotal: number;
  contentGrades: Record<string, number>;
  styleGrades: Record<string, number>;
  gradedTotal: number;
  library: Array<{
    brandId: string;
    name: string;
    total: number;
    bySource: Record<string, number>;
  }>;
  libraryTotal: number;
  libraryBySource: Record<string, number>;
}

export async function getImageSectionStats(): Promise<ImageSectionStats> {
  const {brands, real, loadError} = await loadRealDrafts();
  const slotCounts: Record<SlotCategory, number> = {
    library: 0,
    searched: 0,
    generated: 0,
    existing_wp: 0,
    client: 0,
    needs_generation: 0,
  };
  let slotsTotal = 0;
  const contentGrades: Record<string, number> = {};
  const styleGrades: Record<string, number> = {};
  let gradedTotal = 0;
  for (const {draft} of real) {
    const plan = draft?.images?.plan ?? [];
    const entries = draft?.images?.images ?? {};
    for (const item of plan) {
      slotsTotal += 1;
      slotCounts[slotCategory(entries[item.id])] += 1;
    }
    for (const entry of Object.values(entries)) {
      const vc = entry.vision_check;
      if (!vc) continue;
      gradedTotal += 1;
      const c = String(vc.content_grade);
      const s = String(vc.style_grade);
      contentGrades[c] = (contentGrades[c] ?? 0) + 1;
      styleGrades[s] = (styleGrades[s] ?? 0) + 1;
    }
  }
  const library = await Promise.all(
    brands.map(async b => {
      const res = await listLibraryImages(b.brandId);
      const images = isCoreError(res) ? [] : res.images;
      const bySource: Record<string, number> = {};
      for (const img of images) {
        bySource[img.source] = (bySource[img.source] ?? 0) + 1;
      }
      return {brandId: b.brandId, name: b.name, total: images.length, bySource};
    }),
  );
  const libraryBySource: Record<string, number> = {};
  for (const l of library) {
    for (const [k, v] of Object.entries(l.bySource)) {
      libraryBySource[k] = (libraryBySource[k] ?? 0) + v;
    }
  }
  return {
    loadError,
    slotCounts,
    slotsTotal,
    contentGrades,
    styleGrades,
    gradedTotal,
    library,
    libraryTotal: library.reduce((a, l) => a + l.total, 0),
    libraryBySource,
  };
}

/* ---------------- WordPress imports ---------------- */

export interface WpSectionStats {
  loadError: string | null;
  imports: Array<{
    draftId: string;
    title: string;
    wpPostId: number | null;
    verdict: string;
    coverage: number | null;
    lowCoverage: boolean;
    exportedPostId: number | null;
  }>;
  verdictCounts: Record<string, number>;
  coverageFull: number;
  coverageHigh: number;
  coverageLow: number;
  coverageUnknown: number;
  linkedExports: number;
}

export async function getWpSectionStats(): Promise<WpSectionStats> {
  const {real, loadError} = await loadRealDrafts();
  const imports: WpSectionStats['imports'] = [];
  for (const {summary, draft} of real) {
    if (!draft?.source || draft.source.kind !== 'wp_import') continue;
    const coverage =
      typeof draft.original?.coverage === 'number'
        ? draft.original.coverage
        : typeof draft.original_audit?.coverage === 'number'
          ? draft.original_audit.coverage
          : null;
    imports.push({
      draftId: summary.draft_id,
      title: summary.title || draft.original?.title || summary.draft_id,
      wpPostId: draft.source.wp_post_id ?? null,
      verdict: draft.verdict?.verdict ?? 'none',
      coverage,
      lowCoverage: Boolean(
        draft.original?.low_coverage ?? draft.original_audit?.low_coverage,
      ),
      exportedPostId: draft.wordpress_export?.wp_post_id ?? null,
    });
  }
  const verdictCounts: Record<string, number> = {};
  let coverageFull = 0;
  let coverageHigh = 0;
  let coverageLow = 0;
  let coverageUnknown = 0;
  for (const i of imports) {
    verdictCounts[i.verdict] = (verdictCounts[i.verdict] ?? 0) + 1;
    if (i.coverage === null) coverageUnknown += 1;
    else if (i.coverage >= 1) coverageFull += 1;
    else if (i.coverage >= 0.97) coverageHigh += 1;
    else coverageLow += 1;
  }
  return {
    loadError,
    imports,
    verdictCounts,
    coverageFull,
    coverageHigh,
    coverageLow,
    coverageUnknown,
    linkedExports: imports.filter(i => i.exportedPostId !== null).length,
  };
}

/* ---------------- Activity feed ---------------- */

export type ActivityKind =
  | 'import'
  | 'audit'
  | 'export'
  | 'vision'
  | 'taste'
  | 'pack'
  | 'seo'
  | 'gate'
  | 'draft';

export interface ActivityEvent {
  at: string;
  time: number;
  kind: ActivityKind;
  label: string;
  draftId?: string;
  brandId?: string;
}

const FEED_CAP = 60;

export async function getActivityFeed(): Promise<{
  events: ActivityEvent[];
  loadError: string | null;
}> {
  const {brands, real, loadError} = await loadRealDrafts();
  const events: ActivityEvent[] = [];
  const push = (
    iso: string | null | undefined,
    kind: ActivityKind,
    label: string,
    draftId?: string,
    brandId?: string,
  ) => {
    const time = validTime(iso);
    if (time === null || !iso) return;
    events.push({at: iso, time, kind, label, draftId, brandId});
  };

  for (const {summary, draft, brand} of real) {
    const title = summary.title || summary.draft_id;
    push(summary.updated, 'draft', `Cập nhật bản nháp “${title}”`, summary.draft_id, brand.brandId);
    if (!draft) continue;
    if (draft.source?.kind === 'wp_import') {
      push(
        draft.source.imported_at,
        'import',
        `Nhập bài WordPress #${draft.source.wp_post_id ?? '?'} → “${title}”`,
        summary.draft_id,
        brand.brandId,
      );
    }
    push(
      draft.original_audit?.checked_at,
      'audit',
      `Kiểm toán bài gốc “${title}”`,
      summary.draft_id,
      brand.brandId,
    );
    // Gate runs: only entries the core stamped with ran_at (new
    // runs). Unstamped legacy entries are skipped — push() would
    // drop them anyway, but the label build stays honest here.
    for (const entry of draft.gate_history ?? []) {
      if (!entry.ran_at) continue;
      const quality =
        typeof entry.quality?.weighted_total === 'number'
          ? ` · chất lượng ${entry.quality.weighted_total}`
          : '';
      push(
        entry.ran_at,
        'gate',
        `Chạy cổng “${title}”: ${entry.passed ? 'đạt' : 'chưa đạt'}${quality}`,
        summary.draft_id,
        brand.brandId,
      );
    }
    if (draft.wordpress_export) {
      push(
        draft.wordpress_export.exported_at,
        'export',
        draft.wordpress_export.adopted_existing_post
          ? `Đối soát & nhận lại bài WordPress #${draft.wordpress_export.wp_post_id} của “${title}”`
          : `Xuất WordPress #${draft.wordpress_export.wp_post_id} từ “${title}”`,
        summary.draft_id,
        brand.brandId,
      );
    }
    const entries = draft.images?.images ?? {};
    for (const [slotId, entry] of Object.entries(entries)) {
      if (entry.vision_check?.checked_at) {
        push(
          entry.vision_check.checked_at,
          'vision',
          `Chấm vision ảnh ${slotId} của “${title}” (${entry.vision_check.content_grade}/${entry.vision_check.style_grade})`,
          summary.draft_id,
          brand.brandId,
        );
      }
    }
    const seoRes = await getSeoProfile(summary.draft_id);
    if (!isCoreError(seoRes)) {
      push(seoRes.created_at, 'seo', `Mở hồ sơ SEO “${seoRes.keyword}”`, summary.draft_id, brand.brandId);
      if (seoRes.direction?.decision) {
        push(
          seoRes.direction.decision.decided_at,
          'seo',
          `Duyệt hướng SEO “${seoRes.keyword}”: ${seoRes.direction.decision.decision}`,
          summary.draft_id,
          brand.brandId,
        );
      }
      for (const r of seoRes.reviews ?? []) {
        push(r.recorded_at, 'seo', `Review SEO “${seoRes.keyword}”`, summary.draft_id, brand.brandId);
      }
      if (seoRes.export) {
        push(
          seoRes.export.exported_at,
          'export',
          `Xuất WordPress #${seoRes.export.wp_post_id} (luồng SEO) từ “${title}”`,
          summary.draft_id,
          brand.brandId,
        );
      }
    }
  }

  // Taste verdicts + pack decisions carry their own timestamps.
  for (const b of brands) {
    const tasteRes = await listTasteEntries(b.brandId);
    if (!isCoreError(tasteRes)) {
      for (const e of tasteRes.entries) {
        if (e.corrupt) continue;
        if (e.marked_at && e.verdict) {
          push(e.marked_at, 'taste', `Verdict gu (${b.name}): “${e.ref ?? e.id ?? ''}” — ${e.verdict}`, undefined, b.brandId);
        } else if (e.imported_at) {
          push(e.imported_at, 'taste', `Nạp bài vào lớp gu (${b.name}): “${e.ref ?? e.id ?? ''}”`, undefined, b.brandId);
        }
      }
    }
    const pack = await getPack(b.brandId);
    if (!isCoreError(pack)) {
      for (const item of pack.items ?? []) {
        if (item.decided_at && item.status !== 'proposed') {
          push(item.decided_at, 'pack', `Quyết định gói nghiên cứu (${b.name}): mục ${item.id} — ${item.status}`, undefined, b.brandId);
        }
        if (item.applied_at) {
          push(item.applied_at, 'pack', `Áp dụng mục ${item.id} vào cấu hình (${b.name})`, undefined, b.brandId);
        }
      }
    }
  }

  events.sort((a, b) => b.time - a.time);
  return {events: events.slice(0, FEED_CAP), loadError};
}
