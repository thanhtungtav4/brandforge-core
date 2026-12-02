import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Link} from '@astryxdesign/core/Link';
import {Text} from '@astryxdesign/core/Text';
import type {ActivityEvent, ActivityKind} from '@/lib/core/statsSections';
import {C} from './palette';

const KIND_COLORS: Record<ActivityKind, string> = {
  import: C.info,
  audit: 'var(--color-text-orange)',
  export: C.success,
  vision: 'var(--color-text-purple)',
  taste: 'var(--color-text-pink)',
  pack: 'var(--color-text-teal)',
  seo: C.accent,
  gate: C.warning,
  draft: C.neutral,
};

const KIND_LABELS: Record<ActivityKind, string> = {
  import: 'Nhập WP',
  audit: 'Audit',
  export: 'Xuất WP',
  vision: 'Vision',
  taste: 'Gu viết',
  pack: 'Gói NC',
  seo: 'SEO',
  gate: 'Chạy cổng',
  draft: 'Bản nháp',
};

function dayKey(iso: string): string {
  // Local (Asia/Saigon) calendar day of the stored instant.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(iso));
}

function dayLabel(iso: string): string {
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    weekday: 'long',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date(iso));
}

function timeLabel(iso: string): string {
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(new Date(iso));
}

/**
 * Time-ordered activity feed (round 11), composed ONLY from
 * timestamps the core actually stored — imports, audits, exports,
 * vision checks, taste verdicts, pack decisions, SEO milestones,
 * each draft's `updated` stamp, and gate runs whose entry carries
 * the core's `ran_at` stamp (new runs only; unstamped legacy runs
 * have no honest place on a time axis and stay out).
 */
export function ActivityFeed({events}: {events: ActivityEvent[]}) {
  const days: Array<{key: string; label: string; items: ActivityEvent[]}> = [];
  for (const e of events) {
    const key = dayKey(e.at);
    const last = days[days.length - 1];
    if (last && last.key === key) last.items.push(e);
    else days.push({key, label: dayLabel(e.at), items: [e]});
  }
  return (
    <VStack gap={3}>
      {days.map(day => (
        <VStack key={day.key} gap={1}>
          <Text weight="semibold" display="block">
            {day.label}
          </Text>
          {day.items.map((e, i) => (
            <HStack key={`${e.at}-${i}`} gap={2} vAlign="center">
              <svg width={10} height={10} aria-hidden>
                <circle cx={5} cy={5} r={4} fill={KIND_COLORS[e.kind]} />
              </svg>
              <Text type="supporting" color="secondary">
                {timeLabel(e.at)}
              </Text>
              <Text type="supporting" color="secondary">
                {KIND_LABELS[e.kind]}
              </Text>
              {e.draftId ? (
                <Link href={`/drafts/${e.draftId}`}>{e.label}</Link>
              ) : (
                <Text type="supporting">{e.label}</Text>
              )}
            </HStack>
          ))}
        </VStack>
      ))}
    </VStack>
  );
}
