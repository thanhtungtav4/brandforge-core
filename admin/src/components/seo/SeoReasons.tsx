'use client';

import {VStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import type {SeoReadinessReason} from '@/lib/core/tools';
import {SEO_REASON_LABELS} from '@/lib/labels';

/**
 * The core's export-readiness reasons, rendered as decided by the
 * core: a short Vietnamese label, the reason CODE kept visible,
 * and the core's detail verbatim. Used by the SEO review panel
 * (from get_seo_export_readiness) and by the WordPress export
 * panel (from an export refusal) — one rendering, two sources,
 * never a UI-side re-derivation of the decision.
 */
export function SeoReasonsList({reasons}: {reasons: SeoReadinessReason[]}) {
  return (
    <VStack gap={1}>
      {reasons.map((reason, i) => (
        <Text key={`${reason.code}-${i}`} display="block">
          • {SEO_REASON_LABELS[reason.code] ?? reason.code}{' '}
          <Text type="supporting" color="secondary">
            ({reason.code})
          </Text>
          {reason.items && reason.items.length > 0 && (
            <> — mục: {reason.items.join(', ')}</>
          )}
          <Text type="supporting" color="secondary" display="block">
            {reason.detail}
          </Text>
        </Text>
      ))}
    </VStack>
  );
}
