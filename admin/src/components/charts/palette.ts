/**
 * Chart colours, all theme tokens (AGENTS.md rule: no raw hex).
 * SVG fills/strokes accept CSS var() strings directly, and the
 * tokens flip with the theme, so charts stay theme-correct.
 */
export const C = {
  success: 'var(--color-success)',
  error: 'var(--color-error)',
  warning: 'var(--color-warning)',
  accent: 'var(--color-accent)',
  info: 'var(--color-info)',
  neutral: 'var(--color-neutral)',
  track: 'var(--color-background-muted)',
  border: 'var(--color-border)',
  text: 'var(--color-text-primary)',
  secondary: 'var(--color-text-secondary)',
  card: 'var(--color-background-card)',
} as const;

/** Categorical series colours for multi-line / multi-brand charts. */
export const SERIES: string[] = [
  'var(--color-text-blue)',
  'var(--color-text-green)',
  'var(--color-text-orange)',
  'var(--color-text-purple)',
  'var(--color-text-teal)',
  'var(--color-text-pink)',
  'var(--color-text-cyan)',
  'var(--color-text-yellow)',
];

export const DRAFT_STATUS_COLORS: Record<string, string> = {
  approved: C.success,
  drafting: C.accent,
  rewriting: C.warning,
  failed_gates: C.error,
};

export const PACK_STATUS_COLORS: Record<string, string> = {
  proposed: C.warning,
  approved: C.info,
  edited: 'var(--color-text-teal)',
  rejected: C.error,
  applied: C.success,
};

export const PACK_STATUS_ORDER = [
  'applied',
  'approved',
  'edited',
  'proposed',
  'rejected',
] as const;

export const SEO_STATE_COLORS: Record<string, string> = {
  collecting: C.warning,
  analyzing: 'var(--color-text-orange)',
  direction_review: 'var(--color-text-purple)',
  outline_review: 'var(--color-text-teal)',
  writing: C.accent,
  reviewing: C.info,
  exported: C.success,
};

export const SEO_STATE_ORDER = [
  'collecting',
  'analyzing',
  'direction_review',
  'outline_review',
  'writing',
  'reviewing',
  'exported',
] as const;

export const IMAGE_SOURCE_COLORS: Record<string, string> = {
  library: C.success,
  searched: 'var(--color-text-teal)',
  generated: 'var(--color-text-purple)',
  existing_wp: C.info,
  client: 'var(--color-text-orange)',
  needs_generation: C.neutral,
};

export const REWRITE_VERDICT_COLORS: Record<string, string> = {
  none: C.warning,
  rewrite: C.success,
  audit_only: C.info,
  drop: C.error,
};
