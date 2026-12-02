'use client';

import {ProgressBar} from '@astryxdesign/core/ProgressBar';

/**
 * A ProgressBar whose value label is a pre-formatted STRING, so
 * server components can use it: React Server Components cannot
 * pass function props (like formatValueLabel) across the client
 * boundary. All props here are serializable.
 */
export function LabeledBar({
  label,
  hideLabel,
  value,
  max,
  variant,
  valueText,
  marks,
}: {
  label: string;
  hideLabel?: boolean;
  value: number;
  max: number;
  variant?: 'success' | 'error' | 'accent' | 'warning' | 'neutral';
  valueText: string;
  marks?: Array<{value: number; label: string}>;
}) {
  return (
    <ProgressBar
      label={label}
      isLabelHidden={hideLabel}
      value={value}
      max={max}
      hasValueLabel
      formatValueLabel={() => valueText}
      variant={variant ?? 'accent'}
      marks={marks}
    />
  );
}
