import 'server-only';

import {callTool, isCoreError} from './client';

/**
 * Typed wrappers over the brandforge-core MCP tools the app uses.
 * Result types mirror the core's documented return shapes (see the
 * core README's tool table and mcp_server.py). Core failures arrive
 * in the uniform {error} dialect — `CoreResult<T>` keeps that shape
 * visible at every call site instead of throwing.
 */

export type CoreResult<T> = T | {error: string};
export {isCoreError};

/* ------------------------------------------------------------------ */
/* Drafts                                                              */
/* ------------------------------------------------------------------ */

export interface DraftSummary {
  draft_id: string;
  brand_id: string;
  status: string;
  title: string;
  updated: string;
  corrupt: boolean;
  [key: string]: unknown;
}

export interface DraftSection {
  id?: string;
  section_id?: string;
  heading?: string;
  text?: string;
  intent?: string;
  target_words?: number;
  [key: string]: unknown;
}

export interface DraftOutlineItem {
  id: string;
  heading: string;
  intent?: string;
  target_words?: number;
  text?: string;
  [key: string]: unknown;
}

/** Where an imported draft came from (WP rewrite path): present
 * only on drafts created by import_wordpress_post. */
export interface DraftSource {
  kind: string;
  brand_id?: string;
  site_url?: string;
  wp_post_id?: number;
  wp_url?: string;
  wp_status?: string;
  wp_modified?: string;
  imported_at?: string;
  import_round?: number;
  supersedes?: string | null;
  [key: string]: unknown;
}

/** The imported post's original snapshot — content_html is kept
 * byte-for-byte in the core and never edited by any path; the UI
 * shows only these summary fields, never the raw HTML. */
export interface DraftOriginal {
  title?: string;
  slug?: string;
  excerpt?: string;
  featured_media?: number;
  categories?: number[];
  tags?: number[];
  media?: unknown[];
  raw_blocks?: unknown[];
  links?: unknown[];
  /** Converter coverage, persisted on the draft at import since
   * core commit dd1d4aa (before that it existed only in the
   * import call's own return). Absent on pre-fix imports that
   * were never backfilled — readers must treat it as unknown,
   * never as 0. */
  coverage?: number;
  low_coverage?: boolean;
  warnings?: string[];
  [key: string]: unknown;
}

/** The advisory audit of the ORIGINAL post (spec §3.4): computed
 * over the converted original text, stored on the draft, never in
 * gate_history. Since core commit dd1d4aa the audit also carries
 * the converter's coverage re-measured from the stored snapshot
 * (and `original.coverage` persists the import-time figure); on
 * drafts audited before that fix both are absent — unknown, not 0.
 * original.raw_blocks remains a stored low-coverage signal. */
export interface OriginalAudit {
  checked_at?: string;
  fact_issues: Issue[];
  prohibited_claims: Issue[];
  flagged_claims: unknown[];
  brand_score: number;
  craft_score: number | null;
  coverage?: number | null;
  low_coverage?: boolean;
  [key: string]: unknown;
}

export interface RewriteVerdictRecord {
  verdict: 'rewrite' | 'audit_only' | 'drop' | string;
  reason?: string;
  decided_at?: string;
  [key: string]: unknown;
}

export interface GateHistoryEntry {
  pass: number;
  brand_score: number;
  brand_violations: number;
  fact_issues: number;
  passed: boolean;
  /** When the gate ran (UTC ISO-8601). Stamped by the core on
   * NEW entries only (gates.stamp_gate_entry); entries recorded
   * before that carry no ran_at — never backfilled. */
  ran_at?: string;
  craft_score?: number;
  style_score?: number;
  quality?: {
    profile_id: string;
    weighted_total: number;
    quality_pass: boolean;
    floors_failed: string[];
  };
  [key: string]: unknown;
}

export interface Draft {
  draft_id: string;
  status: string;
  brief: {
    title?: string;
    topic?: string;
    keyword?: string;
    format?: string;
    brand_id?: string;
    persona_id?: string;
    style_profile_id?: string;
    [key: string]: unknown;
  };
  sections: DraftSection[];
  outline?: DraftOutlineItem[];
  content_sha?: string;
  images?: DraftImagesState;
  geo?: {report?: GeoReport};
  geo_status?: {report_current: boolean; judgement_current: boolean};
  source?: DraftSource;
  original?: DraftOriginal;
  original_audit?: OriginalAudit | null;
  verdict?: RewriteVerdictRecord | null;
  gate_history: GateHistoryEntry[];
  wordpress_export?: {
    wp_post_id: number;
    edit_link: string;
    site_url: string;
    exported_at: string;
    /** True when the F2 retry path adopted the post an earlier
     * attempt had already created instead of creating a second. */
    adopted_existing_post?: boolean;
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

export interface Issue {
  type?: string;
  detail?: string;
  message?: string;
  section_id?: string;
  [key: string]: unknown;
}

export interface QualityAxis {
  axis: string;
  label: string;
  weight: number;
  floor: number;
  score: number | null;
  source: 'measured' | 'judged' | 'missing';
  below_floor: boolean;
  grade?: number;
}

export interface QualityReport {
  profile_id: string;
  format: string;
  axes: QualityAxis[];
  weighted_total: number;
  pass_total: number;
  floors_failed: string[];
  quality_pass: boolean;
  measured_axes: string[];
  judged_axes: string[];
  missing_axes: string[];
}

export interface CheckAllReport {
  draft_id: string;
  brand: {
    score: number;
    violations: Issue[];
    failing_sections: string[];
    brand_id: string;
    banned_found: string[];
  };
  fact: {
    ok: boolean;
    issues: Issue[];
    flagged_claims: unknown[];
    failing_sections: string[];
  };
  craft: {
    score: number;
    violations: Issue[];
    metrics?: Record<string, unknown>;
  };
  style: ({score: number; profile_id: string} & Record<string, unknown>) | null;
  quality: QualityReport;
}

export interface GateReport {
  passed: boolean;
  status: string;
  brand_score: number;
  brand_violations: Issue[];
  banned_terms_found: string[];
  fact_issues: Issue[];
  flagged_claims: unknown[];
  failing_sections: string[];
  craft_score: number;
  craft_blocking: boolean;
  instruction: string;
  quality?: QualityReport;
  style_match?: {score: number; profile_id: string} & Record<string, unknown>;
  [key: string]: unknown;
}

export const listDrafts = () =>
  callTool<{drafts: DraftSummary[]; count: number}>('list_drafts');

export const getDraft = (draftId: string) =>
  callTool<CoreResult<Draft>>('get_draft', {draft_id: draftId});

export interface DraftWorkflow {
  draft_id: string;
  step: string;
  actor: 'human' | 'model' | 'either';
  suggested_tool: string | null;
  reasons: string[];
}

export const getDraftWorkflow = (draftId: string) =>
  callTool<CoreResult<DraftWorkflow>>('get_draft_workflow', {draft_id: draftId});

export interface GeoReport {
  geo_score: number | null;
  fixes: Array<{section_id: string; check: string; suggestion: string}>;
}

export const checkGeo = (draftId: string) =>
  callTool<CoreResult<GeoReport>>('check_geo', {draft_id: draftId});

/** `qualityProfile` (a format name → its preset, or a saved custom
 * id) activates the gate's quality layer for this call. Empty =
 * the layer stays off, exactly the legacy hard+craft verdict. The
 * core resolves the profile per call — no brief field carries it
 * (final_gate reads the profile from this argument only). */
export const checkDraftAll = (draftId: string, qualityProfile = '') =>
  callTool<CoreResult<CheckAllReport>>('check_draft_all', {
    draft_id: draftId,
    ...(qualityProfile ? {quality_profile: qualityProfile} : {}),
  });

export const finalGate = (draftId: string, qualityProfile = '') =>
  callTool<CoreResult<GateReport>>('final_gate', {
    draft_id: draftId,
    ...(qualityProfile ? {quality_profile: qualityProfile} : {}),
  });

/* ------------------------------------------------------------------ */
/* Images (library, plan, manifest)                                    */
/* ------------------------------------------------------------------ */

/** AI tags recorded by the host model (the core cannot see images).
 * The fixed shape tag_library_image validates: short phrases only,
 * plus the core's own stamps (tagged_by / tagged_at / tag_count). */
export interface AiTags {
  subjects: string[];
  objects: string[];
  scene: string;
  colours: string[];
  text_in_image: boolean;
  tagged_by?: string;
  tagged_at?: string;
  tag_count?: number;
  [key: string]: unknown;
}

export interface LibraryImage {
  id: string;
  ref: string;
  source: string;
  description: string;
  tags: string[];
  added_at?: string;
  dimensions?: {width: number; height: number};
  ai_tags?: AiTags;
  [key: string]: unknown;
}

export const listLibraryImages = (brandId: string) =>
  callTool<CoreResult<{brand_id: string; images: LibraryImage[]}>>(
    'list_library_images',
    {brand_id: brandId},
  );

/** Add one image to a brand's library (refs only — the core never
 * copies image bytes). Re-adding the same ref+description replaces
 * the entry and preserves any tags already recorded. */
export const addLibraryImage = (args: {
  brandId: string;
  ref: string;
  description: string;
  tags: string[];
  source: string;
  dimensions?: {width: number; height: number};
}) =>
  callTool<CoreResult<LibraryImage>>('add_library_image', {
    brand_id: args.brandId,
    ref: args.ref,
    description: args.description,
    tags: args.tags,
    source: args.source,
    ai_tags: null,
    dimensions: args.dimensions ?? null,
  });

/** Record AI tags produced OUTSIDE the admin (by Ember / the host
 * model, which can actually see the image) onto one library entry.
 * The core validates the fixed tag shape and stamps the record;
 * its validation errors surface verbatim. */
export const tagLibraryImage = (args: {
  brandId: string;
  ref: string;
  aiTags: AiTags;
  dimensions?: {width: number; height: number};
}) =>
  callTool<CoreResult<LibraryImage>>('tag_library_image', {
    brand_id: args.brandId,
    ref: args.ref,
    ai_tags: args.aiTags,
    dimensions: args.dimensions ?? null,
  });

export interface ImagePlanItem {
  id: string;
  role: string;
  section_id: string | null;
  section_heading: string | null;
  section_intent?: string | null;
  purpose?: string;
  prompt?: string;
  aspect?: string;
  format?: string;
  size_budget_kb?: number;
  [key: string]: unknown;
}

export interface VisionCheck {
  content_grade: number;
  style_grade: number;
  notes?: string;
  checked_at?: string;
}

export interface DraftImageEntry {
  source: string;
  ref: string;
  filename?: string;
  alt?: string;
  alt_suggested?: boolean;
  caption?: string;
  description?: string;
  prompt_used?: string;
  from_library?: string | null;
  /** Chain provenance (image search-edit build): kind is
   * library | searched | searched_edited | generated. */
  origin?: {
    kind?: string;
    source_url?: string;
    license_type?: string;
    candidate_id?: string;
    edit_ops?: string[];
    attribution_text?: string;
    [key: string]: unknown;
  } | null;
  wp_media_id?: number;
  vision_check?: VisionCheck;
  [key: string]: unknown;
}

export interface DraftImagesState {
  plan: ImagePlanItem[];
  images: Record<string, DraftImageEntry>;
}

export interface ImageIssue {
  image_id: string;
  type: string;
  detail: string;
}

export interface ImageManifestEntry {
  role: string;
  section_id: string | null;
  ref: string;
  filename: string;
  alt_text: string;
  caption: string;
  description: string;
}

export interface ImageManifest {
  draft_id: string;
  manifest: ImageManifestEntry[];
  ready: boolean;
  issues: ImageIssue[];
  flagged: ImageIssue[];
  warnings: ImageIssue[];
  note?: string;
}

/** The WP-export-ready manifest + the complete image check behind
 * it (issues are hard, flagged/warnings are advisory). A draft with
 * no plan returns an empty manifest with a `note`, not an error. */
export const getImageManifest = (draftId: string) =>
  callTool<CoreResult<ImageManifest>>('get_image_manifest', {
    draft_id: draftId,
  });

export const planImages = (draftId: string) =>
  callTool<
    CoreResult<{
      draft_id: string;
      plan: ImagePlanItem[];
      images: Record<string, DraftImageEntry>;
    }>
  >('plan_images', {draft_id: draftId});

export interface FulfilResult {
  draft_id: string;
  fulfilled: Array<{
    image_id: string;
    library_id: string;
    ref: string;
    score: number;
  }>;
  needs_generation: Array<{
    image_id: string;
    prompt: string;
    style_block?: string;
  }>;
  images: Record<string, DraftImageEntry>;
}

/** Library-first fulfilment of a draft's unfilled slots. Slots with
 * no fitting library entry come back as needs_generation — filling
 * those is the writer/host's job, not the admin's. */
export const fulfilImagesFromLibrary = (draftId: string) =>
  callTool<CoreResult<FulfilResult>>('fulfil_images_from_library', {
    draft_id: draftId,
  });

/* ------------------------------------------------------------------ */
/* Brands / facts                                                      */
/* ------------------------------------------------------------------ */

export interface FactsProfileSummary {
  brand_id: string;
  price_display?: string;
  simulated?: boolean;
  corrupt: boolean;
}

export interface FactEntry {
  id: string;
  keys?: string[];
  content: string;
  [key: string]: unknown;
}

export interface FactsDoc {
  brand_id?: string;
  facts?: Record<string, unknown>;
  entries?: FactEntry[];
  note?: string;
  simulated?: boolean;
  [key: string]: unknown;
}

export const listFactsProfiles = () =>
  callTool<{profiles: FactsProfileSummary[]; default: FactsDoc}>(
    'get_facts',
    {brand_id: ''},
  );

export const getFacts = (brandId: string) =>
  callTool<CoreResult<FactsDoc>>('get_facts', {brand_id: brandId});

/** Persist a brand's whole facts document through the core's
 * save path (schema-checked before writing; a failed validation
 * comes back as {error} and writes nothing). */
export const saveFacts = (brandId: string, doc: Record<string, unknown>) =>
  callTool<CoreResult<FactsDoc>>('save_facts', {
    brand_id: brandId,
    facts: doc,
  });

export interface BrandDraftSummary {
  id: string;
  name: string;
  source_type?: string;
  review_status?: string;
  corrupt: boolean;
}

export const listBrandDrafts = () =>
  callTool<{drafts?: BrandDraftSummary[]} | BrandDraftSummary[]>(
    'get_brand_draft',
    {draft_id: ''},
  );

/** Count of configured facts for a brand: scalar fact fields set on
 * the facts doc + lorebook entries. A display metric for the
 * dashboard, computed from the real facts profile. */
export function countFacts(doc: FactsDoc): number {
  const facts = doc.facts ?? {};
  const scalars = Object.values(facts).filter(
    v => v !== null && v !== undefined && v !== '' &&
      !(Array.isArray(v) && v.length === 0),
  ).length;
  return scalars + (doc.entries?.length ?? 0);
}

/* ------------------------------------------------------------------ */
/* Research pack                                                       */
/* ------------------------------------------------------------------ */

export interface PackSource {
  id: string;
  url: string;
  kind: 'own' | 'competitor' | 'genre' | 'factual';
  legitimacy_basis: string;
  quality: {verdict: 'accept' | 'reject'; reason: string};
  fetched_at: string;
  word_count: number | null;
  [key: string]: unknown;
}

export interface PackItem {
  id: string;
  kind: 'brand_rule' | 'fact' | 'style_candidate' | 'persona_frame' |
    'corpus_choice';
  payload: Record<string, unknown>;
  provenance: {source_url: string; note: string};
  status: 'proposed' | 'approved' | 'edited' | 'rejected' | 'applied';
  reference: boolean;
  contradiction_id: string | null;
  original_payload: Record<string, unknown> | null;
  decided_at: string | null;
  applied_at: string | null;
  decision_note?: string;
}

export interface PackContradiction {
  id: string;
  field: string;
  values: Array<{value: unknown; item_id: string; source_url: string}>;
  item_ids: string[];
  status: 'open' | 'resolved';
  resolution: {
    chosen_item_id: string;
    chosen_value: unknown;
    note: string;
    resolved_at: string;
  } | null;
}

export interface Pack {
  brand_id: string;
  version: number;
  created_at: string;
  updated_at: string;
  sources: PackSource[];
  items: PackItem[];
  contradictions: PackContradiction[];
  quality_rejections: Array<{
    source_id: string;
    url: string;
    reason: string;
    at: string;
  }>;
  counts: {
    items_total: number;
    by_status: Record<string, number>;
    by_kind: Record<string, number>;
    sources: number;
    open_contradictions: PackContradiction[];
  };
  open_contradictions: PackContradiction[];
}

export const getPack = (brandId: string) =>
  callTool<CoreResult<Pack>>('get_pack', {brand_id: brandId});

export const createResearchPack = (brandId: string) =>
  callTool<CoreResult<{brand_id: string; version: number}>>(
    'create_research_pack',
    {brand_id: brandId},
  );

export const decidePackItem = (
  brandId: string,
  itemId: string,
  decision: 'approve' | 'edit' | 'reject',
  editedPayload?: Record<string, unknown>,
  note?: string,
) =>
  callTool<CoreResult<PackItem>>('decide_pack_item', {
    brand_id: brandId,
    item_id: itemId,
    decision,
    edited_payload: editedPayload ?? null,
    note: note ?? '',
  });

export const resolveContradiction = (
  brandId: string,
  contradictionId: string,
  chosenItemId: string,
  note?: string,
) =>
  callTool<CoreResult<PackContradiction>>('resolve_contradiction', {
    brand_id: brandId,
    contradiction_id: contradictionId,
    chosen_item_id: chosenItemId,
    note: note ?? '',
  });

export interface ApplyReport {
  brand_id: string;
  applied: string[];
  already_applied: string[];
  blocked: Array<{item_id: string; reason: string}>;
  failed: Array<{item_id: string; error: string}>;
}

export const applyPack = (brandId: string) =>
  callTool<CoreResult<ApplyReport>>('apply_pack', {brand_id: brandId});

export type PackSourceKind = 'own' | 'competitor' | 'genre' | 'factual';

export interface AddSourceResult extends PackSource {
  page_count: number;
}

/**
 * Record one gathered source in the pack. For an OWN source the
 * caller may pass `pages` — page dicts in fetch_site.py's output
 * shape — which is what build_pack_proposals works from (the core
 * server itself stays offline and never fetches).
 */
export const addPackSource = (args: {
  brandId: string;
  url: string;
  kind: PackSourceKind;
  legitimacyBasis?: string;
  qualityVerdict?: 'accept' | 'reject';
  qualityReason?: string;
  pages?: unknown[];
}) =>
  callTool<CoreResult<AddSourceResult>>('add_pack_source', {
    brand_id: args.brandId,
    url: args.url,
    kind: args.kind,
    legitimacy_basis: args.legitimacyBasis ?? '',
    quality_verdict: args.qualityVerdict ?? 'accept',
    quality_reason: args.qualityReason ?? '',
    pages: args.pages ?? null,
  });

export interface BuildProposalsResult {
  brand_id: string;
  proposed: string[];
  counts: Pack['counts'];
}

export const buildPackProposals = (brandId: string) =>
  callTool<CoreResult<BuildProposalsResult>>('build_pack_proposals', {
    brand_id: brandId,
  });

/* ------------------------------------------------------------------ */
/* Corpora                                                             */
/* ------------------------------------------------------------------ */

export interface Corpus {
  id: string;
  version: number;
  title: string;
  kind: string;
  profile_id: string;
  legitimacy_basis: string;
  word_count: number;
  sample_count: number;
  status: string;
  registered_at: string;
}

export const listCorpora = () =>
  callTool<{corpora: Corpus[]; count: number}>('list_corpora');

/** One registered corpus entry by id (round 9 detail view). An
 * unregistered id comes back as a structured error carrying the
 * available ids. */
export const getCorpusById = (corpusId: string) =>
  callTool<CoreResult<Corpus>>('get_corpus', {corpus_id: corpusId});

export interface StyleProfileSummary {
  id: string;
  name: string;
  brand_id: string;
  sample_count: number;
  total_words: number;
  corrupt: boolean;
}

/** Summaries of every stored style profile — the pick-list for
 * registering a corpus against a profile that already exists. */
export const listStyleProfiles = () =>
  callTool<{
    profiles: StyleProfileSummary[];
    default_id: string;
    default: unknown;
  }>('get_style_profile');

export interface CreateCorpusProfileResult {
  profile_id: string;
  profile: Record<string, unknown>;
  word_count: number;
  sample_count: number;
}

/** Build + persist a style profile for a NEW corpus from pasted
 * samples. The core forces excerpts OFF server-side (corpus
 * profiles hold statistics + traits only — no toggle exists) and
 * returns the MEASURED word/sample counts for registration. */
export const createCorpusProfile = (name: string, samples: string[]) =>
  callTool<CoreResult<CreateCorpusProfileResult>>(
    'create_corpus_profile',
    {name, samples},
  );

/** Register a genre corpus ONCE at system level. The core refuses
 * a duplicate id and a corpus without a legitimacy basis; its
 * validation errors surface verbatim. */
export const registerCorpus = (args: {
  corpusId: string;
  version: number;
  title: string;
  kind: string;
  profileId: string;
  legitimacyBasis: string;
  wordCount: number;
  sampleCount: number;
}) =>
  callTool<CoreResult<Corpus>>('register_corpus', {
    corpus_id: args.corpusId,
    version: args.version,
    title: args.title,
    kind: args.kind,
    profile_id: args.profileId,
    legitimacy_basis: args.legitimacyBasis,
    word_count: args.wordCount,
    sample_count: args.sampleCount,
  });

export interface CorpusChoice {
  brand_id: string;
  corpus_id: string;
  version: number;
  profile_id: string;
  source: string;
  set_at?: string;
}

export const getCorpusChoice = (brandId: string) =>
  callTool<CoreResult<CorpusChoice>>('get_corpus_choice', {
    brand_id: brandId,
  });

export const setCorpusChoice = (brandId: string, corpusId: string) =>
  callTool<CoreResult<CorpusChoice>>('set_corpus_choice', {
    brand_id: brandId,
    corpus_id: corpusId,
  });

export interface ClearCorpusChoiceResult {
  brand_id: string;
  cleared: boolean;
  store_cleared: boolean;
  draft_stamp_cleared: boolean;
}

export const clearCorpusChoice = (brandId: string) =>
  callTool<CoreResult<ClearCorpusChoiceResult>>('clear_corpus_choice', {
    brand_id: brandId,
  });

/* ------------------------------------------------------------------ */
/* Taste                                                               */
/* ------------------------------------------------------------------ */

export interface TasteStatus {
  brand_id: string;
  counts: {pending: number; approved_unchanged: number; edited: number};
  taste_profile: {profile_id?: string; [key: string]: unknown} | null;
}

export const getTasteStatus = (brandId: string) =>
  callTool<CoreResult<TasteStatus>>('get_taste_status', {
    brand_id: brandId,
  });

export interface ImportTasteResult {
  brand_id: string;
  imported: number;
  total: number;
}

/** Import finished article FILES into a brand's taste store as
 * PENDING entries (round 9). The core reads the files itself, so
 * the app's import route first writes the pasted/uploaded texts
 * to the core's taste inbox and passes the paths. Pending is a
 * candidate state, never an approval: imported articles feed a
 * taste profile only after the owner marks each one with
 * mark_article_verdict. Re-importing the same file is a no-op. */
export const importTasteArticles = (brandId: string, fileRefs: string[]) =>
  callTool<CoreResult<ImportTasteResult>>('import_taste_articles', {
    brand_id: brandId,
    file_refs: fileRefs,
  });

export const markArticleVerdict = (args: {
  brandId: string;
  verdict: 'approved_unchanged' | 'edited';
  draftId?: string;
  fileRef?: string;
  editedText?: string;
  note?: string;
}) =>
  callTool<CoreResult<Record<string, unknown>>>('mark_article_verdict', {
    brand_id: args.brandId,
    verdict: args.verdict,
    draft_id: args.draftId ?? '',
    file_ref: args.fileRef ?? '',
    edited_text: args.editedText ?? '',
    note: args.note ?? '',
  });

/* ------------------------------------------------------------------ */
/* WordPress exporter                                                  */
/* ------------------------------------------------------------------ */

export interface WordpressTarget {
  brand_id: string;
  site_url: string;
  username: string;
  post_type: string;
  default_category_id: number | null;
  credentials_configured: boolean;
}

export const getWordpressTarget = (brandId: string) =>
  callTool<CoreResult<WordpressTarget>>('get_wordpress_target', {
    brand_id: brandId,
  });

export const setWordpressTarget = (args: {
  brandId: string;
  siteUrl: string;
  username: string;
  postType?: string;
  defaultCategoryId?: number | null;
}) =>
  callTool<CoreResult<WordpressTarget>>('set_wordpress_target', {
    brand_id: args.brandId,
    site_url: args.siteUrl,
    username: args.username,
    ...(args.postType !== undefined ? {post_type: args.postType} : {}),
    ...(args.defaultCategoryId !== undefined ? {default_category_id: args.defaultCategoryId} : {}),
  });

export interface ExportResult {
  wp_post_id: number;
  edit_link: string;
  post_link: string;
  status: string;
  site_url: string;
  media_uploaded: number;
  warnings: string[];
  /** Fix round F2: true when this call ADOPTED the post an earlier
   * (lost-response) attempt had already created, instead of
   * creating a new one. */
  adopted_existing_post?: boolean;
}

export const exportDraftToWordpress = (
  brandId: string,
  draftId: string,
  force = false,
) =>
  // retry: false (fix round F2) — the export is not blind-retryable:
  // a lost response may mean the post was already created, and the
  // core's own attempt/slug reconciliation handles the retry when
  // the user clicks again.
  callTool<CoreResult<ExportResult>>(
    'export_draft_to_wordpress',
    {
      brand_id: brandId,
      draft_id: draftId,
      force,
    },
    {retry: false},
  );

export interface WpSyncItemResult {
  draft_id: string;
  site_url: string;
  wp_post_id?: number | string;
  changed?: boolean;
  already_synced?: boolean;
  diff?: {
    blocks_changed?: number;
    words_added?: number;
    words_removed?: number;
    [key: string]: unknown;
  };
  taste_entry_id?: string;
  error?: string;
}

export interface WpSyncReport {
  brand_id: string;
  draft_id?: string;
  results: WpSyncItemResult[];
}

/** Pull the owner's WordPress edits back into the taste layer.
 * READ-ONLY against WordPress (GETs only). Pass a draftId for one
 * exported draft, or a brandId for every exported draft of it. */
export const syncWordpressEdits = (args: {
  brandId?: string;
  draftId?: string;
}) =>
  callTool<CoreResult<WpSyncReport>>('sync_wordpress_edits', {
    brand_id: args.brandId ?? '',
    draft_id: args.draftId ?? '',
  });

/* ------------------------------------------------------------------ */
/* Draft admin                                                         */
/* ------------------------------------------------------------------ */

export interface DeleteDraftResult {
  deleted: string;
  status_was: string;
}

/** Delete one stored draft. The core refuses an APPROVED draft
 * unless confirm is true — the UI asks explicitly in that case. */
export const deleteDraft = (draftId: string, confirm: boolean) =>
  callTool<CoreResult<DeleteDraftResult>>('delete_draft', {
    draft_id: draftId,
    confirm,
  });

/* ------------------------------------------------------------------ */
/* Taste profile build                                                 */
/* ------------------------------------------------------------------ */

export interface TasteProfileBuild {
  id: string;
  brand_id: string;
  built_from: number;
  profile: Record<string, unknown>;
}

/** Distil the brand's verdicted articles into its taste profile.
 * The core needs at least 3 verdicted articles and returns its
 * own {error} below that — the UI surfaces it, never fakes it. */
export const buildTasteProfile = (brandId: string) =>
  callTool<CoreResult<TasteProfileBuild>>('build_taste_profile', {
    brand_id: brandId,
  });

/* ------------------------------------------------------------------ */
/* Backups (export / list / restore)                                   */
/* ------------------------------------------------------------------ */

export interface BackupEntry {
  name: string;
  size: number;
  created_at?: string;
  total_files?: number;
  total_bytes?: number;
  corrupt: boolean;
}

export interface ExportResult {
  archive: string;
  total_files: number;
  total_bytes: number;
  stores: Record<string, {files: number; bytes: number}>;
  excluded: Array<{path: string; reason: string}>;
}

export interface RestoreRefusal {
  path: string;
  reason: string;
}

export interface RestoreReport {
  archive: string;
  archive_created_at?: string;
  total_files: number;
  dry_run: boolean;
  confirm: boolean;
  restored: string[];
  skipped_identical: string[];
  skipped_needs_confirm: string[];
  refused: RestoreRefusal[];
  pre_restore_backup: string | null;
}

export const listBackups = () =>
  callTool<{backups: BackupEntry[]; count: number}>('list_backups');

/** Snapshot ALL local stores into one timestamped zip in the
 * core's backups dir. Credential-pattern files are excluded and
 * recorded, never archived. */
export const exportCoreData = () =>
  callTool<CoreResult<ExportResult>>('export_core_data');

/** Restore one archive into the live stores. dryRun=true returns
 * the full plan and writes nothing; differing files land only
 * with confirm=true. Before any real write the core snapshots the
 * current stores as a pre-restore-* archive — the report names it
 * in pre_restore_backup. Core refusals/errors surface verbatim. */
export const restoreCoreData = (
  archiveName: string,
  opts: {confirm?: boolean; dryRun?: boolean} = {},
) =>
  callTool<CoreResult<RestoreReport>>('restore_core_data', {
    archive_name: archiveName,
    confirm: opts.confirm ?? false,
    dry_run: opts.dryRun ?? false,
  });

/* ------------------------------------------------------------------ */
/* SEO five-source research profiles (one per draft)                   */
/* ------------------------------------------------------------------ */

/** The recorded search context: exactly the five spec fields, all
 * required — the core invents no defaults for provenance. */
export interface SeoSearchContext {
  market: string;
  language: string;
  location: string;
  device: string;
  searched_at: string;
}

export interface SeoReadEvent {
  status: string;
  reason: string;
  content_truncated: boolean;
  at: string;
}

export interface SeoSource {
  source_id: string;
  url: string;
  title: string;
  observed_rank: number;
  observed_at: string;
  entry_source: string;
  page_type: string | null;
  /** pending | read | partial | failed | excluded */
  read_status: string;
  read_reason: string;
  read_at: string | null;
  content_truncated: boolean;
  read_events: SeoReadEvent[];
  replaces_source_id: string | null;
  replacement_reason: string;
}

export interface SeoClaim {
  id: string;
  text: string;
  source_ids: string[];
  kind: 'sourced' | 'inference';
  confidence: number | string | null;
  /** e.g. "cites_unread_source:<source_id>" — set by the core when a
   * claim cites a source that was not read/partial (spec A4). */
  flags: string[];
}

export interface SeoAnalysis {
  version: number;
  saved_at: string;
  claims: SeoClaim[];
}

export interface SeoSufficiency {
  read_count: number;
  full_read_count: number;
  required_sources: number;
  shortfall: boolean;
  exception_recorded: boolean;
  proceed_ready: boolean;
}

export interface SeoShortfallException {
  reason: string;
  confirmed_at: string;
  read_count_at_confirmation: number;
}

export interface SeoDirection {
  primary_intent: string;
  secondary_intents: string[];
  rationale_claim_ids: string[];
  analysis_version: number | null;
  proposed_at: string;
  /** proposed | approved | rejected | superseded | invalidated */
  status: string;
  decision: {
    decision: string;
    note: string;
    decided_at: string;
  } | null;
  invalidated_at?: string;
  invalidation_reason?: string;
}

export interface SeoOutlineSection {
  id?: string;
  heading: string;
  intent?: string;
  target_words?: number;
  [key: string]: unknown;
}

export interface SeoOutlineVersion {
  version: number;
  sections: SeoOutlineSection[];
  /** proposed | approved | superseded | invalidated */
  status: string;
  proposed_at: string;
  approved_at: string | null;
  content_sha_at_approval: string | null;
  analysis_version: number | null;
  direction_primary_intent: string | null;
  invalidated_at?: string;
  invalidation_reason?: string;
}

export interface SeoReviewItem {
  key: string;
  label: string;
  status: 'ok' | 'issue' | 'na';
  mandatory: boolean;
  note: string;
}

export interface SeoExpertReview {
  required: boolean;
  /** not_required | pending | done */
  status: string;
  reviewer: string | null;
  reviewed_at: string | null;
}

export interface SeoReview {
  id: string;
  recorded_at: string;
  outline_version: number | null;
  content_sha: string;
  items: SeoReviewItem[];
  verdict: string;
  expert_review: SeoExpertReview;
  invalidated_at: string | null;
  invalidation_reason: string | null;
}

export interface SeoReviewStatus {
  exists: boolean;
  current: boolean;
  review_id: string | null;
  verdict: string | null;
  outline_version: number | null;
  stale_reasons: string[];
  open_mandatory_items: string[];
  expert_blocking: boolean;
}

export interface SeoReopenEntry {
  reason: string;
  at: string;
  from_state: string;
  invalidated_outlines: number[];
  invalidated_reviews: string[];
  direction_invalidated: boolean;
}

export interface SeoProfile {
  schema_version: number;
  draft_id: string;
  brand_id: string;
  keyword: string;
  search_context: SeoSearchContext;
  /** collecting | analyzing | direction_review | outline_review |
   * writing | reviewing | exported */
  state: string;
  version: number;
  created_at: string;
  updated_at: string;
  sources: SeoSource[];
  analysis: SeoAnalysis | null;
  analysis_history: SeoAnalysis[];
  shortfall_exception: SeoShortfallException | null;
  direction: SeoDirection | null;
  direction_history: SeoDirection[];
  outlines: SeoOutlineVersion[];
  reopen_log: SeoReopenEntry[];
  reviews: SeoReview[];
  export: {
    wp_post_id: number;
    site_url: string;
    exported_at: string;
  } | null;
  sufficiency: SeoSufficiency;
  review_status: SeoReviewStatus;
  content_sha?: string | null;
  review_requirements?: {
    mandatory_items: Array<{key: string; label: string}>;
    expert_required: boolean;
  };
}

export interface SeoReadinessReason {
  code: string;
  detail: string;
  /** Present on open_mandatory_items: the blocking item keys. */
  items?: string[];
}

export interface SeoReadiness {
  draft_id: string;
  state: string;
  ready: boolean;
  reasons: SeoReadinessReason[];
}

/** Create the draft's SEO research profile. The brand is pinned by
 * the core from the draft's own brief — the UI never picks one. */
export const createSeoProfile = (
  draftId: string,
  keyword: string,
  searchContext: SeoSearchContext,
) =>
  callTool<CoreResult<SeoProfile>>('create_seo_profile', {
    draft_id: draftId,
    keyword,
    search_context: searchContext,
  });

/** The full profile + computed sufficiency + review currency. A
 * draft without a profile returns the core's "seo profile not
 * found" error — callers treat exactly that as the empty state. */
export const getSeoProfile = (draftId: string) =>
  callTool<CoreResult<SeoProfile>>('get_seo_profile', {
    draft_id: draftId,
  });

export const searchGoogleForDraft = (args: {
  draftId: string;
  country: string;
  language: string;
  location: string;
  device: string;
}) => callTool<CoreResult<SeoProfile & {result_count: number}>>(
  'search_google_for_draft',
  {draft_id: args.draftId, country: args.country, language: args.language,
    location: args.location, device: args.device},
  {retry: false},
);

export const addSeoSource = (args: {
  draftId: string;
  url: string;
  observedRank: number;
  title?: string;
}) =>
  callTool<CoreResult<SeoSource>>('add_seo_source', {
    draft_id: args.draftId,
    url: args.url,
    observed_rank: args.observedRank,
    title: args.title || null,
  });

export const recordSeoSourceRead = (args: {
  draftId: string;
  sourceId: string;
  readStatus: 'read' | 'partial' | 'failed' | 'excluded';
  reason?: string;
  contentTruncated?: boolean;
  pageType?: string | null;
}) =>
  callTool<CoreResult<SeoSource>>('record_source_read', {
    draft_id: args.draftId,
    source_id: args.sourceId,
    read_status: args.readStatus,
    reason: args.reason ?? '',
    content_truncated: args.contentTruncated ?? false,
    page_type: args.pageType ?? null,
  });

export const addSeoReplacementSource = (args: {
  draftId: string;
  replacesSourceId: string;
  url: string;
  observedRank: number;
  reason: string;
  title?: string;
}) =>
  callTool<CoreResult<SeoSource>>('add_replacement_source', {
    draft_id: args.draftId,
    replaces_source_id: args.replacesSourceId,
    url: args.url,
    observed_rank: args.observedRank,
    reason: args.reason,
    title: args.title || null,
  });

export interface SeoClaimInput {
  text: string;
  kind: 'sourced' | 'inference';
  source_ids: string[];
  confidence?: number | string;
}

export const saveSeoAnalysis = (draftId: string, claims: SeoClaimInput[]) =>
  callTool<
    CoreResult<{
      draft_id: string;
      state: string;
      analysis_version: number;
      claims: SeoClaim[];
      flagged_claim_ids: string[];
    }>
  >('save_seo_analysis', {draft_id: draftId, claims});

export const recordSeoShortfallException = (draftId: string, reason: string) =>
  callTool<
    CoreResult<{
      draft_id: string;
      shortfall_exception: SeoShortfallException;
      sufficiency: SeoSufficiency;
    }>
  >('record_shortfall_exception', {draft_id: draftId, reason});

export const saveSeoDirection = (args: {
  draftId: string;
  primaryIntent: string;
  secondaryIntents: string[];
  rationaleClaimIds: string[];
}) =>
  callTool<
    CoreResult<{draft_id: string; state: string; direction: SeoDirection}>
  >('save_seo_direction', {
    draft_id: args.draftId,
    primary_intent: args.primaryIntent,
    secondary_intents: args.secondaryIntents,
    rationale_claim_ids: args.rationaleClaimIds,
  });

/** The USER's decision on the proposed direction — the core never
 * approves its own proposal. */
export const recordSeoDirectionDecision = (
  draftId: string,
  decision: 'approved' | 'rejected',
  note = '',
) =>
  callTool<
    CoreResult<{draft_id: string; state: string; direction: SeoDirection}>
  >('record_direction_decision', {
    draft_id: draftId,
    decision,
    note,
  });

export const proposeSeoOutline = (
  draftId: string,
  sections: Array<{
    heading: string;
    intent?: string;
    target_words?: number;
  }>,
) =>
  callTool<
    CoreResult<{
      draft_id: string;
      state: string;
      version: number;
      outline: SeoOutlineVersion;
    }>
  >('propose_seo_outline', {draft_id: draftId, sections});

export const approveSeoOutline = (draftId: string, version: number) =>
  callTool<
    CoreResult<{draft_id: string; state: string; outline: SeoOutlineVersion}>
  >('approve_seo_outline', {draft_id: draftId, version});

export const reopenSeoAnalysis = (draftId: string, reason: string) =>
  callTool<
    CoreResult<{
      draft_id: string;
      state: string;
      invalidated: {
        outlines: number[];
        reviews: string[];
        direction: boolean;
      };
      from_state: string;
    }>
  >('reopen_seo_analysis', {draft_id: draftId, reason});

export const recordSeoReview = (args: {
  draftId: string;
  items: SeoReviewItem[];
  verdict: 'approved' | 'changes_requested';
  expectedContentSha?: string;
  expectedOutlineVersion?: number;
  expertReview?: {
    required: boolean;
    status?: string;
    reviewer?: string;
  } | null;
}) =>
  callTool<
    CoreResult<{
      draft_id: string;
      state: string;
      review: SeoReview;
      review_status: SeoReviewStatus;
    }>
  >('record_seo_review', {
    draft_id: args.draftId,
    items: args.items,
    verdict: args.verdict,
    expert_review: args.expertReview ?? null,
    ...(args.expectedContentSha ? {expected_content_sha: args.expectedContentSha} : {}),
    ...(args.expectedOutlineVersion !== undefined ? {expected_outline_version: args.expectedOutlineVersion} : {}),
  });

/** THE export-readiness decision — the same one the WordPress
 * exporter enforces. The UI renders it, never re-derives it. */
export const getSeoExportReadiness = (draftId: string) =>
  callTool<CoreResult<SeoReadiness>>('get_seo_export_readiness', {
    draft_id: draftId,
  });

/* ------------------------------------------------------------------ */
/* Brand setup (Setup Assist)                                          */
/* ------------------------------------------------------------------ */

export interface SetupStep {
  key: string;
  status: 'done' | 'proposed' | 'blocked' | 'needs_human';
  detail: string;
}

export interface SetupDossier {
  brand_id: string;
  site_url: string;
  display_name: string;
  prepared_at: string;
  updated_at?: string;
  runs: number;
  steps: SetupStep[];
  brand_draft_id: string;
  preserved_fields: Array<{field: string}>;
  facts_draft: {
    doc?: FactsDoc | null;
    blocked_fields: string[];
    save_ready?: boolean;
    validation_error?: string;
    observations?: number;
    notes?: string[];
  };
  pack: {version: number; counts: Pack['counts']} | null;
  corpus_proposal: {
    status?: string;
    corpus_id?: string | null;
    title?: string;
    confidence?: number;
    reasoning?: string;
    [key: string]: unknown;
  };
  corpus_choice: CorpusChoice | null;
  persona_proposal: {
    candidates?: Array<{
      name?: string;
      archetype?: string;
      stance?: string;
      [key: string]: unknown;
    }>;
    [key: string]: unknown;
  };
  contradictions: Array<{
    field?: string;
    values?: unknown[];
    detail?: string;
    source?: string;
  }>;
  needs_human: Array<{key: string; detail: string}>;
}

/** Prepare a NEW brand's whole setup from its website in one call
 * and return the setup dossier. Nothing goes live: brand stays a
 * draft, facts stay a draft, pack items stay proposed. */
export const prepareBrandSetup = (
  siteUrl: string,
  brandId: string,
  displayName: string,
) =>
  callTool<CoreResult<SetupDossier>>('prepare_brand_setup', {
    site_url: siteUrl,
    brand_id: brandId,
    display_name: displayName,
  });

/** The current setup dossier for a prepared brand — step state is
 * derived from the live stores, so it stays true after creation. */
export const getBrandSetup = (brandId: string) =>
  callTool<CoreResult<SetupDossier>>('get_brand_setup', {
    brand_id: brandId,
  });

/* ------------------------------------------------------------------ */
/* Brand configuration (round 8): quality profile, brand voice,        */
/* persona, style profiles                                             */
/* ------------------------------------------------------------------ */

export interface QualityProfile {
  id: string;
  format: string;
  weights: Record<string, number>;
  floors: Record<string, number>;
  pass_total: number;
  source: 'preset' | 'custom' | string;
  [key: string]: unknown;
}

/** Resolve a Quality Profile: a format name → the shipped preset;
 * a saved custom id → that profile. Unknown ids come back in the
 * core's {error, formats} shape. */
export const getQualityProfile = (formatOrId: string) =>
  callTool<CoreResult<QualityProfile> & {formats?: string[]}>(
    'get_quality_profile',
    {format_or_id: formatOrId},
  );

/** The format list, from the core itself: resolving an empty id is
 * a structured error whose payload carries `formats`. Used so the
 * UI never keeps its own copy of the core's format set. */
export async function getQualityFormats(): Promise<string[]> {
  const res = await getQualityProfile('');
  return res.formats ?? [];
}

/** Persist a CUSTOM Quality Profile for a format. The UI sends
 * weights only — floors and pass_total stay the core's design
 * constants (displayed from the profile, never edited here). */
export const saveQualityProfile = (
  format: string,
  weights: Record<string, number>,
) =>
  callTool<CoreResult<QualityProfile>>('save_quality_profile', {
    format,
    weights,
  });

export interface QualityProfileSummary {
  id: string;
  format: string;
  pass_total: number;
  weights?: Record<string, number>;
  corrupt?: boolean;
  [key: string]: unknown;
}

/** The saved CUSTOM Quality Profiles (round 9): the pick-list
 * counterpart to get_quality_profile's by-id lookup. Shipped
 * format presets are NOT listed — they are not stored profiles.
 * Corrupt files are listed as corrupt, never silently skipped. */
export const listQualityProfiles = () =>
  callTool<{profiles: QualityProfileSummary[]; count: number}>(
    'list_quality_profiles',
  );

/** The brand configuration document shape shared by the live brand
 * YAML (get_brand) and the stored brand drafts (get_brand_draft):
 * one schema, two stores. Kept loose — the view layer picks the
 * fields it renders. */
/** One vocabulary entry: a plain term string, or the extractor's
 * object shape ({term, count, instead_of, ...}). */
export type VocabEntry =
  | string
  | {term?: string; count?: number; instead_of?: string; [key: string]: unknown};

export interface BrandConfigDoc {
  brand?: {
    id?: string;
    name?: string;
    simulated?: boolean;
    version?: number;
    review_status?: string;
    source_type?: string;
    [key: string]: unknown;
  };
  voice?: {
    traits?: unknown[];
    pov?: string;
    reader_address?: string | null;
    sentence_rules?: {
      median_words_default?: number[];
      median_words_by_format?: Record<string, number[]>;
      max_sentence_words?: number;
      [key: string]: unknown;
    };
    formatting_rules?: string[];
    banned_terms?: string[];
    prohibited_claims?: string[];
    [key: string]: unknown;
  };
  vocabulary?: {
    /** Entries are OBJECTS on extracted brand drafts
     * ({term, count, instead_of} — brand_extract.extract_vocabulary)
     * and plain strings on hand-written configs; both shapes are
     * live data, so consumers must handle either (Codex review
     * 23 Nov: stringifying the object shape rendered
     * "[object Object]" and a save would have replaced the objects
     * with garbage strings). */
    use?: VocabEntry[];
    exact?: string[];
    banned?: VocabEntry[];
    glossary?: unknown[];
    [key: string]: unknown;
  };
  examples?: unknown[];
  anti_examples?: unknown[];
  claims_and_guardrails?: {
    requires_evidence?: string[];
    prohibited_claims?: string[];
    unsupported_claim_marker?: string;
    [key: string]: unknown;
  };
  visual?: {
    style_summary?: string;
    palette?: string[];
    medium?: string;
    mood?: string;
    composition?: string;
    avoid?: string[];
    [key: string]: unknown;
  };
  qualitative?: {
    tone_traits?: unknown[];
    audience_guess?: string;
    positioning?: string;
    differentiators?: string[];
    [key: string]: unknown;
  };
  review_notes?: string[];
  [key: string]: unknown;
}

/** The LIVE brand config of the server brand (Mộc Brew's YAML).
 * The core serves this unconditionally — it is only the operative
 * config for the server brand itself; other brands' operative
 * config is their stored brand draft (the gate path resolves
 * brief.brand_id → that brand's stored draft). */
export const getBrand = () =>
  callTool<CoreResult<BrandConfigDoc>>('get_brand');

/** One stored brand draft by id (the brand slug). */
export const getBrandDraftById = (draftId: string) =>
  callTool<CoreResult<BrandConfigDoc>>('get_brand_draft', {
    draft_id: draftId,
  });

export interface UpdateBrandDraftResult {
  draft: BrandConfigDoc;
  updated_fields: string[];
  brand_id: string;
}

/** Persist FIELD EDITS to an existing brand draft (round 9 hooks
 * the round-8 editor up to the core's update_brand_draft). The
 * patch is partial: object sections merge one level deep, lists /
 * scalars replace only when named, an explicit null sets null,
 * and everything the patch does not name is preserved exactly —
 * inferred_fields stamps and review_status included. The merged
 * draft passes the core's own validation before anything is
 * written; validation failures come back as structured errors. */
export const updateBrandDraft = (
  brandId: string,
  patch: Record<string, unknown>,
) =>
  callTool<CoreResult<UpdateBrandDraftResult>>('update_brand_draft', {
    brand_id: brandId,
    patch,
  });

export interface PersonaCard {
  default_persona_id?: string;
  spec?: string;
  spec_version?: string;
  /** Where the persona came from when read per brand (round 9):
   * 'brand' = the persona that brand's own drafts name;
   * 'server_default' = the brand names none, so the server
   * default is shown — the core marks the fallback explicitly,
   * never silently. Absent on the legacy no-brand read. */
  persona_source?: 'brand' | 'server_default' | string;
  data?: {
    name?: string;
    description?: string;
    personality?: string;
    scenario?: string;
    system_prompt?: string;
    post_history_instructions?: string;
    first_mes?: string;
    character_version?: string;
    creator_notes?: string;
    tags?: string[];
    extensions?: {
      default_brand_id?: string;
      language?: string;
      point_of_view?: string;
      reader_address?: string;
      role?: string;
      [key: string]: unknown;
    };
    [key: string]: unknown;
  };
  [key: string]: unknown;
}

/** The author Persona (Character Card V2). With a brand id the
 * core resolves the persona THAT BRAND's drafts name (the same
 * resolution the writer/gate path applies) and stamps
 * persona_source 'brand' — or 'server_default' when the brand
 * names none. Without a brand id: the legacy server default. */
export const getPersona = (brandId = '') =>
  callTool<CoreResult<PersonaCard>>('get_persona', {
    brand_id: brandId,
  });

export interface StyleFingerprint {
  word_count?: number;
  sentence_count?: number;
  sentence_len?: {median?: number; mean?: number; stdev?: number};
  short_sentence_share?: number;
  long_sentence_share?: number;
  paragraph_len_median?: number;
  question_rate?: number;
  exclamation_rate?: number;
  first_person_rate?: number;
  reader_rate?: number;
  number_density?: number;
  type_token_ratio?: number;
  [key: string]: unknown;
}

export interface StyleProfile {
  id: string;
  name: string;
  brand_id: string;
  algorithm_version?: number;
  fingerprint?: StyleFingerprint;
  fingerprint_stale?: {from_version?: number; to_version?: number; reason?: string};
  qualitative?: {
    tone_traits?: unknown[];
    opening_patterns?: string[];
    closing_patterns?: string[];
    signature_devices?: string[];
    stance?: string;
    never_do?: string[];
    [key: string]: unknown;
  };
  consistency_warnings?: string[];
  created_from?: {sample_count?: number; total_words?: number};
  [key: string]: unknown;
}

/** One stored Style Profile by id (refreshed by the core, so a
 * stale fingerprint arrives with its fingerprint_stale stamp). */
export const getStyleProfileById = (profileId: string) =>
  callTool<CoreResult<StyleProfile> & {available?: unknown[]}>(
    'get_style_profile',
    {profile_id: profileId},
  );

export interface StyleAnalysis {
  fingerprint?: StyleFingerprint;
  per_sample?: unknown[];
  consistency?: {warnings?: string[]; [key: string]: unknown};
  warnings?: string[];
  [key: string]: unknown;
}

/** Measure pasted samples' style fingerprint (no persistence). */
export const analyzeStyle = (samples: string[]) =>
  callTool<CoreResult<StyleAnalysis>>('analyze_style', {samples});

/** Build + persist a Style Profile from samples. store_excerpts
 * is never sent: the core default is False and the UI offers no
 * toggle — other people's writing is kept as fingerprint +
 * distilled traits only. */
export const saveStyleProfile = (
  name: string,
  samples: string[],
  brandId: string,
) =>
  callTool<CoreResult<StyleProfile>>('save_style_profile', {
    name,
    samples,
    brand_id: brandId,
  });

export interface StyleMatchResult {
  score: number;
  metrics: Array<{
    metric: string;
    profile_value: number;
    draft_value: number;
    within_range: boolean;
    reliability?: string;
  }>;
  advice: string[];
  fingerprint_warning?: string;
  profile_id?: string;
  [key: string]: unknown;
}

/** Advisory closeness check of a pasted text against a profile. */
export const styleMatchText = (text: string, profileId: string) =>
  callTool<CoreResult<StyleMatchResult>>('style_match', {
    text,
    profile_id: profileId,
  });

export interface BrandVoiceComparison {
  labels?: {a?: string; b?: string};
  corpus?: {a?: {pages?: number; words?: number}; b?: {pages?: number; words?: number}};
  fingerprint?: {a?: StyleFingerprint; b?: StyleFingerprint};
  claims?: {a?: number; b?: number; [key: string]: unknown};
  gaps?: string[];
  [key: string]: unknown;
}

/** Compare two FETCHED sites' voices (pages from fetch_site). */
export const compareBrandVoice = (
  pagesA: Array<Record<string, unknown>>,
  pagesB: Array<Record<string, unknown>>,
) =>
  callTool<CoreResult<BrandVoiceComparison>>('compare_brand_voice', {
    pages_a: pagesA,
    pages_b: pagesB,
  });

/* ------------------------------------------------------------------ */
/* Craft library (round 9): technique cards, exemplars, glossary       */
/* ------------------------------------------------------------------ */

export interface CraftCard {
  id: string;
  name: string;
  instruction: string;
  good_example?: string;
  bad_example?: string;
  source_note?: string;
  core?: boolean;
  triggers?: {
    formats?: string[];
    intents?: string[];
    keywords?: string[];
  };
  [key: string]: unknown;
}

/** Layer 4 technique cards, retrieved lorebook-style: cards stay
 * dormant until format / intent / keyword triggers fire; at most
 * 3 cards, at most 1 always-on core card. This is exactly the
 * retrieval the writing flow gets — the library page shows what
 * fires, not a rewritten catalogue. */
export const getCraftCards = (
  format: string,
  intent = '',
  query = '',
) =>
  callTool<{
    format: string;
    intent: string;
    cards: CraftCard[];
    count: number;
  }>('get_craft_cards', {format, intent, query});

export interface Exemplar {
  id: string;
  format: string;
  text: string;
  why_it_works?: string[];
  [key: string]: unknown;
}

/** The few-shot style anchor passage(s) for one format
 * (blog_intro / product / social / email / comparison). All
 * passages are ORIGINAL texts written as style anchors. */
export const getExemplars = (format: string) =>
  callTool<{format: string; exemplars: Exemplar[]; count: number}>(
    'get_exemplars',
    {format},
  );

export interface GlossaryTerm {
  term: string;
  note?: string;
  [key: string]: unknown;
}

export interface GlossaryGroup {
  label_vi?: string;
  terms?: GlossaryTerm[];
  [key: string]: unknown;
}

export interface DomainGlossary {
  name?: string;
  brand_id?: string | null;
  groups?: Record<string, GlossaryGroup>;
  sensory_groups?: string[];
  weak_words?: Array<{word: string; replace_with: string}>;
  [key: string]: unknown;
}

/** The domain glossary: no group → every group + the weak words;
 * one group → that group only. */
export const getDomainGlossary = (group = '') =>
  callTool<CoreResult<DomainGlossary>>('get_domain_glossary', {
    group,
  });

/* ------------------------------------------------------------------ */
/* Section variants (round 9): best-of-N scoring                       */
/* ------------------------------------------------------------------ */

export interface VariantHardViolation {
  type: string;
  term?: string;
  detail?: string;
  [key: string]: unknown;
}

export interface ScoredVariant {
  index: number;
  rank: number;
  text: string;
  eligible: boolean;
  hard_violations: VariantHardViolation[];
  scores: {
    brand: number | null;
    craft: number | null;
    style: number | null;
    composite: number;
  };
  violations: Array<Record<string, unknown>>;
  fact_issues: Array<Record<string, unknown>>;
  flagged_claims: string[];
  craft_violations: Array<Record<string, unknown>>;
  notes: string[];
}

export interface SectionVariantsResult {
  role: string;
  format: string;
  brand_id: string;
  style_profile_id: string | null;
  ranked: ScoredVariant[];
  best_index: number | null;
  scored_in_isolation: string[];
  not_scored: Array<{axis: string; reason: string}>;
}

/** Best-of-N: rank 2–5 candidate texts for ONE section role with
 * the gate's own checkers, in the context of a stored draft
 * (brand, facts, format and style profile resolve from it). A
 * variant carrying a banned term or an unflagged fact issue is
 * INELIGIBLE and ranks last however fluent it is. Axes that need
 * the full draft (seo, coherence) come back in not_scored —
 * never faked. Changes no state. */
export const scoreSectionVariants = (args: {
  draftId: string;
  sectionRole: string;
  variants: string[];
}) =>
  callTool<CoreResult<SectionVariantsResult>>('score_section_variants', {
    section_role: args.sectionRole,
    variants: args.variants,
    draft_id: args.draftId,
  });

/* ------------------------------------------------------------------ */
/* Draft editor (round 10): brief, sections, outline, context          */
/* ------------------------------------------------------------------ */

/** The brief shape the core validates: topic + format required;
 * keyword/title/intent/persona_id/style_profile_id optional;
 * brand_id selects the brand whose rules/facts/persona resolve.
 * The UI sends only fields the core actually consumes — nothing
 * invented. */
export interface BriefInput {
  topic: string;
  format: string;
  brand_id?: string;
  title?: string;
  keyword?: string;
  intent?: string;
  persona_id?: string;
  style_profile_id?: string;
  [key: string]: unknown;
}

export interface BriefValidation {
  valid: boolean;
  status: string;
  refused_claims: string[];
  brand_id: string;
  persona_id: string;
  instruction: string;
}

/** Validate a brief against ITS OWN brand (prohibited-claim
 * detection included: a brief asking for a banned claim comes
 * back valid=false / status="refused"). Changes no state. */
export const validateBrief = (brief: BriefInput) =>
  callTool<CoreResult<BriefValidation>>('validate_brief', {brief});

export interface StartDraftResult {
  draft_id: string;
  status: string;
  brief: BriefInput;
}

/** Start a new draft for a brief. The core does NOT validate
 * here — the UI validates first and refuses to create an invalid
 * brief, mirroring the host flow's discipline. */
export const startDraft = (brief: BriefInput) =>
  callTool<CoreResult<StartDraftResult>>('start_draft', {brief});

export interface SaveSectionResult {
  draft_id: string;
  saved: string;
  sections_saved: string[];
  rewrite_count: number;
}

/** Save (or overwrite) ONE section. intent/target_words omitted
 * on an overwrite keep the stored values (the core's R8 rule) —
 * the UI sends them only when the user actually edited them. */
export const saveSection = (args: {
  draftId: string;
  sectionId: string;
  heading: string;
  text: string;
  intent?: string;
  targetWords?: number;
}) =>
  callTool<CoreResult<SaveSectionResult>>('save_section', {
    draft_id: args.draftId,
    section_id: args.sectionId,
    heading: args.heading,
    text: args.text,
    intent: args.intent ?? null,
    target_words: args.targetWords ?? null,
  });

export interface MakeOutlineResult {
  ok: boolean;
  source: string;
  outline: DraftOutlineItem[];
  stored_in_draft: boolean;
  error?: string;
}

/** Make an outline for the brief and STORE it into the draft
 * (draft_id given). No proposed outline → the core's
 * deterministic template for the format. The validation-failure
 * shape is {ok: false, error} rather than a bare {error}. */
export const makeOutline = (brief: BriefInput, draftId: string) =>
  callTool<MakeOutlineResult>('make_outline', {
    brief,
    proposed_outline: null,
    draft_id: draftId,
  });

export interface AssembledContext {
  format: string;
  brand_id: string;
  persona_id: string;
  counts: {sources: number; craft_cards: number; exemplars: number};
  style_profile: {id: string; name: string} | null;
  style_profile_source?: string;
  style_profile_error?: string;
  ordered_context: Array<{order: number; part: string; chars: number}>;
  context_text: string;
  truncated_parts: string[];
  depth_material?: {
    applied_items: number;
    fact_items: number;
    source_excerpts: number;
  };
  depth_material_error?: string;
  [key: string]: unknown;
}

/** Assemble the ordered writing context for a brief — the exact
 * parts the writing model must follow (persona → brand → craft →
 * style → facts → depth material → exemplar → task → reminder).
 * Read-only: a VIEWER for what the writer gets, nothing is
 * written back. */
export const assembleContext = (brief: BriefInput) =>
  callTool<CoreResult<AssembledContext>>('assemble_context', {brief});

/* ------------------------------------------------------------------ */
/* Single checkers (round 10): one layer at a time                     */
/* ------------------------------------------------------------------ */

export interface BrandCheckResult {
  score: number;
  violations: Issue[];
  failing_sections: string[];
  brand_id: string;
  banned_found: string[];
}

export const brandCheckDraft = (draftId: string) =>
  callTool<CoreResult<BrandCheckResult>>('brand_check', {
    draft_id: draftId,
  });

export interface FactCheckResult {
  ok: boolean;
  issues: Issue[];
  flagged_claims: unknown[];
  failing_sections: string[];
}

export const factCheckDraft = (draftId: string) =>
  callTool<CoreResult<FactCheckResult>>('fact_check', {
    draft_id: draftId,
  });

export interface CraftCheckResult {
  score: number;
  violations: Issue[];
  failing_sections?: string[];
  metrics?: Record<string, unknown>;
  [key: string]: unknown;
}

export const craftCheckDraft = (draftId: string) =>
  callTool<CoreResult<CraftCheckResult>>('craft_check', {
    draft_id: draftId,
  });

export interface SeoCheckResult {
  title: string;
  meta_description: string;
  keyword: string;
  keyword_in_title: boolean;
  headings: string[];
  headings_ok: boolean;
  meta_length: number;
  meta_ok: boolean;
}

export const seoCheckDraft = (draftId: string) =>
  callTool<CoreResult<SeoCheckResult>>('seo_check', {draft_id: draftId});

/** quality_score's report: the QualityReport shape plus the
 * draft id and depth_context (what material the depth axis was
 * graded against — metadata only, never a score input). */
export interface QualityScoreResult extends QualityReport {
  draft_id: string;
  depth_context?: string;
}

export const qualityScoreDraft = (draftId: string) =>
  callTool<CoreResult<QualityScoreResult>>('quality_score', {
    draft_id: draftId,
  });

/* ------------------------------------------------------------------ */
/* Images (round 10): check, vision grades, slot assignment            */
/* ------------------------------------------------------------------ */

export interface ImageCheckResult {
  ok: boolean;
  draft_id: string;
  complete: boolean;
  issues: ImageIssue[];
  flagged: ImageIssue[];
}

/** The deterministic image checker on demand (the manifest read
 * already runs the complete variant; this exposes both, incl.
 * the stuffed-alt / duplication / style-lock findings). */
export const imageCheck = (draftId: string, complete: boolean) =>
  callTool<CoreResult<ImageCheckResult>>('image_check', {
    draft_id: draftId,
    complete,
  });

/** Record vision grades the AI produced in the MAIN app (it can
 * see the image; the core and this admin cannot). Grades are
 * 0/1/2 per the core's rubric; a 0 fails that slot in
 * image_check until the image is replaced. */
export const recordVisionCheck = (args: {
  draftId: string;
  imageId: string;
  contentGrade: number;
  styleGrade: number;
  notes?: string;
}) =>
  callTool<
    CoreResult<{draft_id: string; image_id: string; vision_check: VisionCheck}>
  >('record_vision_check', {
    draft_id: args.draftId,
    image_id: args.imageId,
    content_grade: args.contentGrade,
    style_grade: args.styleGrade,
    notes: args.notes ?? '',
  });

export interface SetImageResult {
  draft_id: string;
  image_id: string;
  image: DraftImageEntry;
  notes: ImageIssue[];
}

/** Assign/replace ONE planned slot's image by ref/URL. Sources
 * here are 'ai' (generated for this article — pass promptUsed)
 * and 'client' (the client's real photo); 'searched' fulfilment
 * belongs to the image-chain v2 flow (candidate vetting) and is
 * deliberately not offered by this form. Overwriting a slot
 * drops the previous image's vision grades — the core owns that
 * rule; empty alt → the core's suggestion, marked as such. */
export const setImage = (args: {
  draftId: string;
  imageId: string;
  source: 'ai' | 'client';
  ref: string;
  alt?: string;
  caption?: string;
  description?: string;
  filename?: string;
  promptUsed?: string;
}) =>
  callTool<CoreResult<SetImageResult>>('set_image', {
    draft_id: args.draftId,
    image_id: args.imageId,
    source: args.source,
    ref: args.ref,
    alt: args.alt ?? '',
    caption: args.caption ?? '',
    description: args.description ?? '',
    filename: args.filename ?? '',
    prompt_used: args.promptUsed ?? '',
  });

/* ------------------------------------------------------------------ */
/* Taste entries (round 10): the per-entry listing                     */
/* ------------------------------------------------------------------ */

export interface TasteEntry {
  /** Present on summarisable entries; corrupt rows carry only
   * index + corrupt (the house list discipline: never skipped). */
  id?: string;
  ref?: string;
  source?: string;
  verdict?: string;
  imported_at?: string | null;
  marked_at?: string | null;
  word_count?: number;
  index?: number;
  corrupt: boolean;
}

export interface TasteEntriesResult {
  brand_id: string;
  entries: TasteEntry[];
  count: number;
}

/** Every taste entry of a brand — the listing counterpart to
 * get_taste_status's counts, so pending articles imported in ANY
 * session (admin, host app, WP sync) are findable again for
 * their per-article verdict. Article text is not returned. */
export const listTasteEntries = (brandId: string) =>
  callTool<CoreResult<TasteEntriesResult>>('list_taste_entries', {
    brand_id: brandId,
  });

/* ------------------------------------------------------------------ */
/* WordPress rewrite path (round 10): audit + the owner's verdict      */
/* ------------------------------------------------------------------ */

/** Re-run the original-post audit over the converted original
 * text (e.g. after the brand's facts changed). Overwrites
 * original_audit on the draft; gate_history is never touched.
 * Refused for drafts that are not WordPress imports. */
export const auditImportedPost = (draftId: string) =>
  callTool<CoreResult<{draft_id: string; original_audit: OriginalAudit}>>(
    'audit_imported_post',
    {draft_id: draftId},
  );

/** Record the OWNER's verdict on an imported draft: rewrite
 * (enters the writing flow; export opens), audit_only (the audit
 * stands; no rewrite, no export) or drop (recorded only —
 * removing the post on WordPress is the owner's hand, never a
 * tool's). Export is refused unless the standing verdict is
 * rewrite. */
export const setRewriteVerdict = (
  draftId: string,
  verdict: 'rewrite' | 'audit_only' | 'drop',
  reason = '',
) =>
  callTool<CoreResult<{draft_id: string; verdict: RewriteVerdictRecord}>>(
    'set_rewrite_verdict',
    {draft_id: draftId, verdict, reason},
  );

/* ------------------------------------------------------------------ */
/* WordPress posts browser: list + import picker                       */
/* ------------------------------------------------------------------ */

export interface WpPostSummary {
  wp_post_id: number;
  title: string;
  status: string;
  date: string;
  modified: string;
  link: string;
}

export interface WpPostList {
  brand_id: string;
  site_url: string;
  /** False = no Application Password on file: only published
   * posts are visible (the public view), whatever was asked. */
  credentials_configured: boolean;
  posts: WpPostSummary[];
  count: number;
}

/** List the brand's WordPress posts (READ-ONLY — a GET). A brand
 * without a configured target gets the core's structured error,
 * which the panel renders as its configure-first note. */
export const listWordpressPosts = (brandId: string, status = '') =>
  callTool<CoreResult<WpPostList>>('list_wordpress_posts', {
    brand_id: brandId,
    status,
    per_page: 50,
  });

export interface WpImportResult {
  brand_id: string;
  draft_id: string;
  wp_post_id: number;
  sections: number;
  /** Conversion coverage 0–1, computed by the core at import time. */
  coverage: number;
  low_coverage: boolean;
  raw_blocks: number;
  word_count: number;
  no_text: boolean;
  suggested_verdict: string | null;
  warnings: string[];
  [key: string]: unknown;
}

/** Import ONE WordPress post into a core draft (READ-ONLY against
 * WordPress — GETs only). retry: false, the export rule: a lost
 * response may mean the import already landed, and the core's own
 * duplicate refusal (which names the existing draft) is the
 * reconciliation the user should see — not a blind re-fire. */
export const importWordpressPost = (brandId: string, wpPostId: number) =>
  callTool<CoreResult<WpImportResult>>(
    'import_wordpress_post',
    {brand_id: brandId, wp_post_id: wpPostId},
    {retry: false},
  );

/** What the brand page needs to render one post row as already
 * imported: the live (non-superseded) imported draft for that
 * wp_post_id, its standing verdict, and — when the core persists
 * them on the draft — the import coverage figures. Coverage is
 * read opportunistically: older cores return it only in the
 * import call's own report, so absence is normal, not an error. */
export interface ImportedDraftInfo {
  draft_id: string;
  draft_status: string;
  verdict: string | null;
  coverage?: number;
  low_coverage?: boolean;
}

/** Read persisted coverage off a draft record wherever the core
 * keeps it (top level, source block, or original block). Returns
 * an empty object when the draft carries none. */
export function draftCoverage(draft: Draft): {
  coverage?: number;
  low_coverage?: boolean;
} {
  const spots: Array<Record<string, unknown> | undefined> = [
    draft as Record<string, unknown>,
    draft.source as Record<string, unknown> | undefined,
    draft.original as Record<string, unknown> | undefined,
  ];
  for (const spot of spots) {
    if (!spot) continue;
    const coverage =
      typeof spot.coverage === 'number' ? spot.coverage : undefined;
    const low =
      typeof spot.low_coverage === 'boolean'
        ? spot.low_coverage
        : undefined;
    if (coverage !== undefined || low !== undefined) {
      return {coverage, low_coverage: low};
    }
  }
  return {};
}

/* ------------------------------------------------------------------ */
/* CRUD completion: persona save + guarded deletes                     */
/* ------------------------------------------------------------------ */

export interface SavePersonaResult {
  persona_id: string;
  created: boolean;
  persona: PersonaCard;
}

/** Create or update a persona card. The core validates the card
 * through the persona loader rules before writing (invalid shape
 * = structured error, nothing written); a name that already
 * resolves updates its file in place, a new name creates one.
 * `created` in the result says which happened. */
export const savePersona = (persona: Record<string, unknown>) =>
  callTool<CoreResult<SavePersonaResult>>('save_persona', {persona});

export interface RemoveLibraryImageResult {
  removed: string;
  brand_id: string;
  file_action: 'moved' | 'external' | 'unmanaged' | 'missing' | string;
  file_moved_to: string | null;
}

/** Remove one library image. Without confirm the core returns a
 * preview ({needs_confirm, would_remove}); with confirm the
 * record is dropped and a core-managed file is MOVED into the
 * library/inbox root's _removed/ folder — never unlinked. */
export const removeLibraryImage = (
  brandId: string,
  imageId: string,
  confirm: boolean,
) =>
  callTool<CoreResult<RemoveLibraryImageResult>>('remove_library_image', {
    brand_id: brandId,
    image_id: imageId,
    confirm,
  });

/** Delete one style profile. The core refuses while the corpus
 * registry or a brand's taste profile references it — the refusal
 * names the reference. Preview without confirm. */
export const deleteStyleProfile = (profileId: string, confirm: boolean) =>
  callTool<CoreResult<{deleted: string; profile_id: string}>>(
    'delete_style_profile',
    {profile_id: profileId, confirm},
  );

/** Delete one CUSTOM quality profile. Built-in format presets
 * are refused by the core (code-defined, no file to delete). */
export const deleteQualityProfile = (profileId: string, confirm: boolean) =>
  callTool<CoreResult<{deleted: string; profile_id: string}>>(
    'delete_quality_profile',
    {profile_id: profileId, confirm},
  );

export interface UnregisterCorpusResult {
  unregistered: string;
  corpus_id: string;
  style_profile_id?: string;
  style_profile_deleted: boolean;
}

/** Remove one corpus registry entry. Refused while any brand's
 * corpus choice points at it (brands named). The style profile
 * itself is NOT deleted — the result says so. */
export const unregisterCorpus = (corpusId: string, confirm: boolean) =>
  callTool<CoreResult<UnregisterCorpusResult>>('unregister_corpus', {
    corpus_id: corpusId,
    confirm,
  });

/** Delete one draft's SEO profile. A profile in state `exported`
 * is refused by the core — it is the historical record of a
 * delivered article. The article draft itself is never touched. */
export const deleteSeoProfile = (draftId: string, confirm: boolean) =>
  callTool<CoreResult<{deleted: string; draft_id: string}>>(
    'delete_seo_profile',
    {draft_id: draftId, confirm},
  );

/** Delete one backup archive (bare .zip filename only — the core
 * applies restore's traversal discipline). Preview without
 * confirm. */
export const deleteBackup = (archiveName: string, confirm: boolean) =>
  callTool<CoreResult<{deleted?: boolean; archive: string}>>(
    'delete_backup',
    {archive_name: archiveName, confirm},
  );

export interface DeleteWordpressTargetResult {
  deleted: string;
  brand_id: string;
  secrets_touched: boolean;
}

/** Remove one brand's WordPress target record. The Application
 * Password lives outside this store and is never touched —
 * the result states it (secrets_touched: false). */
export const deleteWordpressTarget = (brandId: string, confirm: boolean) =>
  callTool<CoreResult<DeleteWordpressTargetResult>>(
    'delete_wordpress_target',
    {brand_id: brandId, confirm},
  );

export interface DeleteBrandResult {
  deleted?: string;
  brand_id: string;
  blockers?: string[];
  needs_confirm?: boolean;
  would_delete?: {brand_draft: string};
}

/** Delete one brand's draft document — guarded, never cascaded.
 * moc-brew is refused outright; dependent stores (drafts,
 * research pack, taste, facts, image library, WP target) come
 * back as `blockers` and must be removed first. */
export const deleteBrand = (brandId: string, confirm: boolean) =>
  callTool<CoreResult<DeleteBrandResult>>('delete_brand', {
    brand_id: brandId,
    confirm,
  });

/** Persist a WHOLE brand draft document for a brand that has
 * none yet (the manual brand creation path). NOT the core's
 * save_brand_draft tool — that one BUILDS a draft from fetched
 * site pages; create_brand_draft stores the given document
 * through the same loaders validation (a competitor draft's
 * examples are re-stamped reference_only at the boundary) and
 * is create-only: an existing brand id is refused, never
 * silently overwritten. */
export const createBrandDraft = (draft: Record<string, unknown>) =>
  callTool<CoreResult<BrandConfigDoc>>('create_brand_draft', {draft});
