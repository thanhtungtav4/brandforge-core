'use client';

import {useMemo, useState} from 'react';
import {Button} from '@astryxdesign/core/Button';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading, Text} from '@astryxdesign/core/Text';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Selector} from '@astryxdesign/core/Selector';
import {Switch} from '@astryxdesign/core/Switch';
import {TextInput} from '@astryxdesign/core/TextInput';
import type {DraftSummary} from '@/lib/core/tools';
import {DRAFT_STATUS_LABELS} from '@/lib/labels';
import {DraftsTable} from './DraftsTable';

export interface DraftBrandMeta {
  brandId: string;
  name: string;
  simulated: boolean;
}

const PAGE_SIZE = 50;

/**
 * The drafts list at real scale (review H3): 106 flat rows — ~99
 * of them simulated-testbed drafts — buried the ~9 real ones and
 * made the mobile page 9.432px tall. Now: search by title, filter
 * by brand and status, simulated-brand drafts hidden behind a
 * switch (default off), results grouped by brand, and rendering
 * capped in pages of 50 with a "show more" button.
 */
export function DraftsExplorer({
  drafts,
  brands,
  initialBrand,
  initialStatus,
}: {
  drafts: DraftSummary[];
  brands: DraftBrandMeta[];
  /** Pre-filters from the URL (statistics charts link here with
   * ?brand= / ?status= — round 3). */
  initialBrand?: string;
  initialStatus?: string;
}) {
  const [query, setQuery] = useState('');
  const [brandFilter, setBrandFilter] = useState(initialBrand ?? 'all');
  const [statusFilter, setStatusFilter] = useState(
    initialStatus ?? 'all',
  );
  const [showSimulated, setShowSimulated] = useState(() =>
    initialBrand
      ? Boolean(brands.find(b => b.brandId === initialBrand)?.simulated)
      : false,
  );
  const [shown, setShown] = useState(PAGE_SIZE);

  const brandById = useMemo(
    () => new Map(brands.map(b => [b.brandId, b])),
    [brands],
  );
  const simulatedIds = useMemo(
    () => new Set(brands.filter(b => b.simulated).map(b => b.brandId)),
    [brands],
  );
  const statuses = useMemo(
    () => [...new Set(drafts.map(d => d.status))].sort(),
    [drafts],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return drafts.filter(d => {
      if (!showSimulated && simulatedIds.has(d.brand_id)) return false;
      if (brandFilter !== 'all' && d.brand_id !== brandFilter) return false;
      if (statusFilter !== 'all' && d.status !== statusFilter) return false;
      if (q && !(d.title || d.draft_id).toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [drafts, query, brandFilter, statusFilter, showSimulated, simulatedIds]);

  // Group by brand, in the order the brands were passed in (the
  // dashboard's order: real brands first, simulated last).
  const groups = useMemo(() => {
    const order = new Map(brands.map((b, i) => [b.brandId, i]));
    const byBrand = new Map<string, DraftSummary[]>();
    for (const d of filtered) {
      byBrand.set(d.brand_id, [...(byBrand.get(d.brand_id) ?? []), d]);
    }
    return [...byBrand.entries()].sort(
      (a, b) =>
        (order.get(a[0]) ?? 99) - (order.get(b[0]) ?? 99) ||
        a[0].localeCompare(b[0]),
    );
  }, [filtered, brands]);

  const visible = filtered.slice(0, shown);

  return (
    <VStack gap={3}>
      <HStack gap={3} vAlign="center" wrap="wrap">
        <TextInput
          label="Tìm theo tiêu đề"
          isLabelHidden
          placeholder="Tìm theo tiêu đề…"
          value={query}
          onChange={v => {
            setQuery(v);
            setShown(PAGE_SIZE);
          }}
        />
        <Selector
          label="Brand"
          isLabelHidden
          size="sm"
          value={brandFilter}
          options={[
            {value: 'all', label: 'Mọi brand'},
            ...brands
              .filter(b => showSimulated || !b.simulated)
              .map(b => ({value: b.brandId, label: b.name})),
          ]}
          onChange={v => {
            setBrandFilter(v ?? 'all');
            setShown(PAGE_SIZE);
          }}
        />
        <Selector
          label="Trạng thái"
          isLabelHidden
          size="sm"
          value={statusFilter}
          options={[
            {value: 'all', label: 'Mọi trạng thái'},
            ...statuses.map(s => ({
              value: s,
              label: DRAFT_STATUS_LABELS[s] ?? s,
            })),
          ]}
          onChange={v => {
            setStatusFilter(v ?? 'all');
            setShown(PAGE_SIZE);
          }}
        />
        <Switch
          label="Hiện cả brand giả lập"
          size="sm"
          value={showSimulated}
          onChange={v => {
            setShowSimulated(v);
            setShown(PAGE_SIZE);
          }}
        />
      </HStack>

      <Text type="supporting" color="secondary" display="block">
        {filtered.length} bản nháp khớp bộ lọc
        {!showSimulated &&
          ` (đang ẩn ${drafts.filter(d => simulatedIds.has(d.brand_id)).length} nháp của brand giả lập)`}
      </Text>

      {filtered.length === 0 ? (
        <EmptyState
          title="Không có bản nháp nào khớp"
          description="Thử nới bộ lọc, hoặc bật “Hiện cả brand giả lập”."
        />
      ) : brandFilter === 'all' && groups.length > 1 ? (
        groups.map(([brandId, rows]) => {
          const meta = brandById.get(brandId);
          const groupVisible = rows.filter(d => visible.includes(d));
          if (groupVisible.length === 0) return null;
          return (
            <VStack key={brandId} gap={2}>
              <Heading level={2}>
                {meta?.name ?? brandId} ({rows.length})
              </Heading>
              <DraftsTable drafts={groupVisible} />
            </VStack>
          );
        })
      ) : (
        <DraftsTable drafts={visible} />
      )}

      {filtered.length > shown && (
        <HStack gap={2}>
          <Button
            label={`Hiện thêm ${Math.min(PAGE_SIZE, filtered.length - shown)} (đang hiện ${shown}/${filtered.length})`}
            variant="secondary"
            size="sm"
            onClick={() => setShown(s => s + PAGE_SIZE)}
          />
        </HStack>
      )}
    </VStack>
  );
}
