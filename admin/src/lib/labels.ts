/** Vietnamese UI labels for the core's enum values. */

import type {PackItem} from '@/lib/core/tools';

export const ITEM_KIND_LABELS: Record<string, string> = {
  brand_rule: 'Luật brand',
  fact: 'Sự kiện',
  style_candidate: 'Ứng viên văn phong',
  persona_frame: 'Khung persona',
  corpus_choice: 'Lựa chọn corpus',
};

export const ITEM_STATUS_LABELS: Record<string, string> = {
  proposed: 'Chờ duyệt',
  approved: 'Đã duyệt',
  edited: 'Đã sửa & duyệt',
  rejected: 'Đã bỏ',
  applied: 'Đã áp dụng',
};

export const ITEM_STATUS_VARIANTS: Record<
  string,
  'neutral' | 'info' | 'success' | 'warning' | 'error'
> = {
  proposed: 'warning',
  approved: 'info',
  edited: 'info',
  rejected: 'error',
  applied: 'success',
};

export const SOURCE_KIND_LABELS: Record<string, string> = {
  own: 'Site của brand',
  competitor: 'Đối thủ',
  genre: 'Thể loại',
  factual: 'Nguồn sự kiện',
};

export const FACT_FIELD_LABELS: Record<string, string> = {
  price: 'Giá',
  price_display: 'Giá hiển thị',
  price_vnd_per_250g: 'Giá (đồng/250g)',
  pack_weight_g: 'Khối lượng gói (g)',
  pack_weight_option_g: 'Tùy chọn khối lượng (g)',
  origin: 'Nguồn gốc',
  known_price_vnd: 'Giá đã biết (đồng)',
  delivery_days: 'Thời gian giao (ngày)',
  roast_weekday: 'Ngày rang',
  entry: 'Mục lorebook',
  claim: 'Claim cần bằng chứng',
};

export const SETUP_STEP_LABELS: Record<string, string> = {
  site_fetch: 'Đọc website',
  brand_draft: 'Nháp brand',
  facts: 'Sự kiện',
  research_pack: 'Gói nghiên cứu',
  corpus_choice: 'Kho văn phong',
  persona: 'Persona',
  wordpress_target: 'Đích WordPress',
};

export const SETUP_STATUS_LABELS: Record<string, string> = {
  done: 'Xong',
  proposed: 'Đã đề xuất',
  blocked: 'Bị chặn',
  needs_human: 'Cần bạn quyết',
};

export const SETUP_STATUS_VARIANTS: Record<
  string,
  'neutral' | 'info' | 'success' | 'warning' | 'error'
> = {
  done: 'success',
  proposed: 'info',
  blocked: 'error',
  needs_human: 'warning',
};

export const DRAFT_STATUS_LABELS: Record<string, string> = {
  drafting: 'Đang viết',
  rewriting: 'Đang viết lại',
  approved: 'Đã duyệt qua cổng',
  failed_gates: 'Không qua cổng',
};

export const DRAFT_STATUS_VARIANTS: Record<
  string,
  'neutral' | 'info' | 'success' | 'warning' | 'error'
> = {
  drafting: 'neutral',
  rewriting: 'warning',
  approved: 'success',
  failed_gates: 'error',
};

/** Render an arbitrary payload value compactly for display. */
export function displayValue(value: unknown): string {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') {
    return String(value);
  }
  return JSON.stringify(value, null, 2);
}

/** Truncate a string for one-line summaries, with an ellipsis. */
export function truncateText(text: string, max = 140): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max - 1).trimEnd()}…`;
}

/**
 * A short, readable excerpt of a claim item's stored value. Claim
 * values in the pack are scraped page texts (nav chrome and all) —
 * the reviewer needs the claim itself, not the page. When the
 * flagged phrase can be found in the value, the excerpt is a
 * window of at most ~140 characters centred on it. When it can
 * NOT be found (the core sometimes stores a truncated page-head
 * snippet that never contained the claim sentence), this returns
 * null and the card says so instead of printing chrome — the
 * full value stays one tap away in "Xem payload".
 */
export function claimExcerpt(value: unknown, phrase?: unknown): string | null {
  const raw = typeof value === 'string' ? value : displayValue(value);
  const clean = raw.replace(/\s+/g, ' ').trim();
  const needle = typeof phrase === 'string' ? phrase.trim() : '';
  if (needle) {
    const idx = clean.indexOf(needle);
    if (idx < 0) return null;
    const start = Math.max(0, idx - 55);
    const end = Math.min(clean.length, idx + needle.length + 80);
    return `${start > 0 ? '…' : ''}${clean.slice(start, end)}${end < clean.length ? '…' : ''}`;
  }
  return truncateText(clean, 140);
}

/** Format an ISO timestamp the way the drafts table already does
 * ("2026-11-22 12:52") instead of leaking the raw ISO string. */
export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return '';
  return iso.slice(0, 16).replace('T', ' ');
}

/** Human byte size for backup archives ("362 KB", "1,2 MB"). */
export function formatBytes(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined || !Number.isFinite(bytes)) {
    return '—';
  }
  if (bytes < 1024) return `${bytes} B`;
  const units = ['KB', 'MB', 'GB'];
  let value = bytes / 1024;
  let unit = units[0];
  for (let i = 1; i < units.length && value >= 1024; i++) {
    value /= 1024;
    unit = units[i];
  }
  return `${value.toLocaleString('vi-VN', {maximumFractionDigits: 1})} ${unit}`;
}

/* ------------------------------------------------------------------ */
/* SEO five-source workflow                                            */
/* ------------------------------------------------------------------ */

/** Workflow steps in order — the stepper's seven stages. The core
 * has no stored `ready_to_export` state (readiness is computed);
 * the last step lights up from the computed decision / the export
 * record instead. */
export const SEO_STEPS: Array<{states: string[]; label: string}> = [
  {states: ['collecting'], label: 'Thu thập'},
  {states: ['analyzing'], label: 'Phân tích'},
  {states: ['direction_review'], label: 'Duyệt hướng'},
  {states: ['outline_review'], label: 'Duyệt outline'},
  {states: ['writing'], label: 'Viết'},
  {states: ['reviewing'], label: 'Review'},
  {states: ['exported'], label: 'Xuất'},
];

export const SEO_STATE_LABELS: Record<string, string> = {
  collecting: 'Thu thập',
  analyzing: 'Phân tích',
  direction_review: 'Duyệt hướng',
  outline_review: 'Duyệt outline',
  writing: 'Viết',
  reviewing: 'Review',
  exported: 'Đã xuất',
};

export const SEO_READ_STATUS_LABELS: Record<string, string> = {
  pending: 'Chưa đọc',
  read: 'Đã đọc',
  partial: 'Đọc một phần',
  failed: 'Đọc lỗi',
  excluded: 'Đã loại',
};

export const SEO_READ_STATUS_VARIANTS: Record<
  string,
  'neutral' | 'info' | 'success' | 'warning' | 'error'
> = {
  pending: 'neutral',
  read: 'success',
  partial: 'warning',
  failed: 'error',
  excluded: 'neutral',
};

export const SEO_PAGE_TYPE_LABELS: Record<string, string> = {
  article: 'Bài viết',
  product: 'Trang sản phẩm',
  category: 'Trang danh mục',
  video: 'Video',
  tool: 'Công cụ',
  other: 'Khác',
};

export const SEO_OUTLINE_STATUS_LABELS: Record<string, string> = {
  proposed: 'Chờ duyệt',
  approved: 'Đang hiệu lực',
  superseded: 'Đã thay thế',
  invalidated: 'Đã mất hiệu lực',
};

export const SEO_OUTLINE_STATUS_VARIANTS: Record<
  string,
  'neutral' | 'info' | 'success' | 'warning' | 'error'
> = {
  proposed: 'warning',
  approved: 'success',
  superseded: 'neutral',
  invalidated: 'error',
};

export const SEO_DIRECTION_STATUS_LABELS: Record<string, string> = {
  proposed: 'Chờ bạn quyết',
  approved: 'Đã duyệt',
  rejected: 'Đã từ chối',
  superseded: 'Đã thay thế',
  invalidated: 'Đã mất hiệu lực',
};

export const SEO_REVIEW_ITEM_STATUS_LABELS: Record<string, string> = {
  ok: 'Đạt',
  issue: 'Có vấn đề',
  na: 'Không áp dụng',
};

export const SEO_VERDICT_LABELS: Record<string, string> = {
  approved: 'Duyệt',
  changes_requested: 'Yêu cầu sửa',
};

/** Short Vietnamese label per export-readiness reason code. The
 * code itself stays visible next to the label and the core's
 * detail renders verbatim — the UI never re-derives the decision. */
export const SEO_REASON_LABELS: Record<string, string> = {
  state_not_exportable: 'Chưa tới bước xuất',
  no_approved_outline: 'Chưa có outline được duyệt',
  edited_after_outline_approval: 'Nội dung đã đổi sau khi duyệt outline',
  outline_structure_changed: 'Các mục trong bài chưa khớp dàn ý đã duyệt',
  outline_pending: 'Có dàn ý mới đang chờ duyệt',
  no_review_recorded: 'Chưa có review',
  review_invalidated: 'Review đã mất hiệu lực',
  review_stale_outline: 'Review gắn với outline cũ',
  review_stale_content: 'Review gắn với nội dung cũ',
  open_mandatory_items: 'Còn mục bắt buộc chưa đạt',
  expert_review_pending: 'Chờ chuyên gia duyệt',
  review_changes_requested: 'Review yêu cầu sửa bài',
  never_ran_gate: 'Chưa chạy cổng cuối',
  gate_failed: 'Cổng cuối chưa đạt',
  edited_after_pass: 'Nội dung đã đổi sau khi qua cổng',
  pass_unverifiable: 'Không xác minh được lần qua cổng cũ',
};

/** Why a standing review is not current (review_status codes). */
export const SEO_STALE_REASON_LABELS: Record<string, string> = {
  no_review_recorded: 'Chưa có review nào',
  review_invalidated: 'Review đã mất hiệu lực khi mở lại phân tích',
  review_stale_outline: 'Outline đã đổi sau lần review này',
  review_stale_content: 'Nội dung đã đổi sau lần review này',
};

/**
 * One-line plain-text label for a pack item, for lists that must
 * identify an item WITHOUT printing its raw `item-…` id (apply
 * preview, blocked/failed banners): kind + the payload's own
 * identifying detail, truncated.
 */
export function itemSummaryText(item: PackItem): string {
  const kind = ITEM_KIND_LABELS[item.kind] ?? item.kind;
  const p = item.payload;
  if (item.kind === 'fact') {
    const field = typeof p.field === 'string' ? p.field : '';
    const fieldLabel = FACT_FIELD_LABELS[field] ?? field;
    if (field === 'claim') {
      const phrase = typeof p.phrase === 'string' ? p.phrase : '';
      return `${kind} — ${fieldLabel}${phrase ? `: “${phrase}”` : ''}`;
    }
    return `${kind} — ${fieldLabel}: ${truncateText(displayValue(p.value), 60)}`;
  }
  if (item.kind === 'corpus_choice') {
    return `${kind} — ${String(p.corpus_id ?? '')} v${String(p.version ?? '')}`;
  }
  if (item.kind === 'brand_rule') {
    const brand = (p.brand ?? {}) as {name?: string};
    return `${kind} — ${brand.name ?? 'brand'}`;
  }
  if (item.kind === 'style_candidate') {
    return `${kind} — ${String(p.name ?? '')}`;
  }
  if (item.kind === 'persona_frame') {
    const data = (p.data ?? {}) as {name?: string};
    return `${kind} — ${data.name ?? ''}`;
  }
  return kind;
}

/** Image slot fulfilment categories (stats round 11). The keys
 * are the app's composition buckets over the core's stored entry
 * shape — see statsSections.ts slotCategory for the mapping. */
export const IMAGE_SOURCE_LABELS: Record<string, string> = {
  library: 'Từ thư viện',
  searched: 'Tìm & chỉnh sửa',
  generated: 'AI tạo',
  existing_wp: 'Ảnh sẵn trên WordPress',
  client: 'Ảnh khách gửi',
  needs_generation: 'Chưa có ảnh',
};

/** Verdict buckets for imported WordPress posts (stats round 11).
 * `none` = the owner has not decided yet — verdicts are per-post
 * human calls, the stats only count them. */
export const REWRITE_VERDICT_LABELS: Record<string, string> = {
  none: 'Chưa có verdict',
  rewrite: 'Viết lại',
  audit_only: 'Chỉ audit',
  drop: 'Bỏ bài',
};

/** Taste verdict labels for the activity feed (stats round 11). */
export const TASTE_VERDICT_LABELS: Record<string, string> = {
  approved_unchanged: 'Duyệt nguyên văn',
  edited: 'Duyệt sau khi sửa',
  rejected: 'Không duyệt',
};
