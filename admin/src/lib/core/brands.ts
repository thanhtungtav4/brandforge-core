import 'server-only';

import {
  countFacts,
  getCorpusChoice,
  getDraft,
  getFacts,
  getPack,
  getTasteStatus,
  isCoreError,
  listBrandDrafts,
  listDrafts,
  listFactsProfiles,
  type CorpusChoice,
  type TasteStatus,
} from './tools';

/**
 * Brand discovery + per-brand status for the dashboard and the
 * corpora page. There is no single "list brands" core tool — a
 * brand exists in the core as the union of its stores, so the app
 * composes the set from the facts profiles, the brand drafts and
 * the drafts' brand ids (plus the server brand, moc-brew), then
 * reads each brand's status from the same tools the surfaces use.
 */

export interface BrandStatus {
  brandId: string;
  name: string;
  simulated: boolean;
  factsCount: number | null;
  corpusChoice: CorpusChoice | null;
  taste: TasteStatus | null;
  draftsTotal: number;
  draftsApproved: number;
  pack: {
    itemsTotal: number;
    proposed: number;
    openContradictions: number;
  } | null;
  lastGate: {
    draftId: string;
    passed: boolean;
    weightedTotal: number | null;
    brandScore: number;
    craftScore: number | null;
  } | null;
}

const KNOWN_NAMES: Record<string, string> = {
  'moc-brew': 'Mộc Brew',
  mambagiaokhoe: 'Mắm Bà Giáo Khỏe',
  'cao-nguyen-moc': 'Cao Nguyên Mộc',
};

export async function listBrandStatuses(): Promise<BrandStatus[]> {
  const [profilesRes, brandDraftsRes, draftsRes] = await Promise.all([
    listFactsProfiles(),
    listBrandDrafts(),
    listDrafts(),
  ]);

  const profiles = isCoreError(profilesRes) ? [] : profilesRes.profiles;
  const brandDrafts = Array.isArray(brandDraftsRes)
    ? brandDraftsRes
    : (brandDraftsRes.drafts ?? []);
  const drafts = isCoreError(draftsRes) ? [] : draftsRes.drafts;

  const ids = new Set<string>(['moc-brew']);
  for (const p of profiles) ids.add(p.brand_id);
  for (const d of brandDrafts) ids.add(d.id);
  for (const d of drafts) ids.add(d.brand_id);

  const nameById = new Map<string, string>();
  for (const d of brandDrafts) {
    if (d.name) nameById.set(d.id, d.name);
  }
  const simulatedById = new Map<string, boolean>();
  for (const p of profiles) {
    simulatedById.set(p.brand_id, Boolean(p.simulated));
  }

  const statuses = await Promise.all(
    [...ids].map(async (brandId): Promise<BrandStatus> => {
      const [factsDoc, choice, taste, pack] = await Promise.all([
        getFacts(brandId),
        getCorpusChoice(brandId),
        getTasteStatus(brandId),
        getPack(brandId),
      ]);
      const brandDraftsOfBrand = drafts.filter(d => d.brand_id === brandId);
      // Mini gate bars on the card: the newest draft's latest gate
      // run, if it has one. One extra read per brand, only when the
      // brand has drafts at all.
      let lastGate: BrandStatus['lastGate'] = null;
      const newest = [...brandDraftsOfBrand].sort((a, b) =>
        b.updated.localeCompare(a.updated),
      )[0];
      if (newest) {
        const full = await getDraft(newest.draft_id);
        if (!isCoreError(full) && full.gate_history?.length) {
          const last = full.gate_history[full.gate_history.length - 1];
          lastGate = {
            draftId: newest.draft_id,
            passed: last.passed,
            weightedTotal: last.quality?.weighted_total ?? null,
            brandScore: last.brand_score,
            craftScore: last.craft_score ?? null,
          };
        }
      }
      const storedName = nameById.get(brandId);
      return {
        brandId,
        name:
          storedName && storedName !== brandId
            ? storedName
            : (KNOWN_NAMES[brandId] ?? brandId),
        simulated: simulatedById.get(brandId) ?? brandId === 'moc-brew',
        factsCount: isCoreError(factsDoc) ? null : countFacts(factsDoc),
        corpusChoice: isCoreError(choice) ? null : choice,
        taste: isCoreError(taste) ? null : taste,
        draftsTotal: brandDraftsOfBrand.length,
        draftsApproved: brandDraftsOfBrand.filter(
          d => d.status === 'approved',
        ).length,
        pack: isCoreError(pack)
          ? null
          : {
              itemsTotal: pack.counts.items_total,
              proposed: pack.counts.by_status.proposed ?? 0,
              openContradictions: pack.counts.open_contradictions.length,
            },
        lastGate,
      };
    }),
  );

  // Real client brands first, simulated testbed last (the order
  // the dashboard promises); within each group, most drafts first,
  // then brand id for stability (review M5 — the old sort was by
  // draft count alone, which put the simulated Mộc Brew testbed,
  // with its ~99 test drafts, at the top).
  return statuses.sort(
    (a, b) =>
      Number(a.simulated) - Number(b.simulated) ||
      b.draftsTotal - a.draftsTotal ||
      a.brandId.localeCompare(b.brandId),
  );
}

/**
 * Display name for one brand id, for page titles that only carry
 * the id (review L1 — the pack page titled itself with the raw
 * id). Resolution mirrors listBrandStatuses: the brand draft's
 * stored name from the core first, then the known-names fallback.
 */
export async function getBrandDisplayName(brandId: string): Promise<string> {
  const brandDraftsRes = await listBrandDrafts();
  const brandDrafts = Array.isArray(brandDraftsRes)
    ? brandDraftsRes
    : (brandDraftsRes.drafts ?? []);
  const stored = brandDrafts.find(d => d.id === brandId)?.name;
  if (stored && stored !== brandId) return stored;
  return KNOWN_NAMES[brandId] ?? brandId;
}
