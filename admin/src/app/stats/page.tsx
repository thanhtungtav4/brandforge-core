import {Banner} from '@astryxdesign/core/Banner';
import {Card} from '@astryxdesign/core/Card';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Grid} from '@astryxdesign/core/Grid';
import {Heading, Text} from '@astryxdesign/core/Text';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Link} from '@astryxdesign/core/Link';
import {ActivityFeed} from '@/components/charts/ActivityFeed';
import {DonutChart} from '@/components/charts/DonutChart';
import {HBarChart} from '@/components/charts/HBarChart';
import {QualityTrend} from '@/components/charts/QualityTrend';
import {StackedSegments} from '@/components/charts/StackedSegments';
import {LabeledBar} from '@/components/LabeledBar';
import {getStats} from '@/lib/core/stats';
import {
  getActivityFeed,
  getImageSectionStats,
  getSeoSectionStats,
  getWpSectionStats,
} from '@/lib/core/statsSections';
import {
  DRAFT_STATUS_LABELS,
  IMAGE_SOURCE_LABELS,
  REWRITE_VERDICT_LABELS,
  SEO_STATE_LABELS,
} from '@/lib/labels';
import {
  DRAFT_STATUS_COLORS,
  REWRITE_VERDICT_COLORS,
  SEO_STATE_ORDER,
  C,
} from '@/components/charts/palette';

export const dynamic = 'force-dynamic';

/**
 * Statistics. Every number is aggregated in the app from the
 * core's existing tool outputs — see lib/core/stats.ts and
 * lib/core/statsSections.ts for the definitions. Real brands
 * only; the simulated testbed would drown the real work ~10:1.
 *
 * Round 11: sections are independently available — each chart
 * renders when ITS data exists and shows its own empty state
 * otherwise (before this round the page hid everything when
 * there were no real drafts, even when research-pack data
 * existed). New sections: SEO 5-source progress, image status,
 * WordPress import/rewrite status, an activity feed over the
 * timestamps the core actually stored, and an honest panel for
 * external metrics (no source connected — no invented numbers).
 *
 * Quality over time: the core stamps `ran_at` on NEW
 * gate_history entries, so the trend below plots stamped runs
 * against real time (Asia/Saigon labels). Legacy entries carry
 * no stamp and are never given an invented time — a chart whose
 * scope has no stamped run keeps the run-sequence axis, and in a
 * time-axis chart the unstamped points stay off the axis (their
 * scores still list in the legend, in run order).
 */
/** A section whose core reads failed shows this instead of its
 * empty state — an error is not "no data" (Codex review 23 Nov). */
function LoadErrorNote({message}: {message: string}) {
  return (
    <Banner
      status="error"
      title="Không tải được dữ liệu từ core"
      description={`Mục này đang trống vì lỗi tải, không phải vì chưa có dữ liệu. Lỗi: ${message}`}
    />
  );
}

export default async function StatsPage() {
  const [stats, seo, images, wp, activityRes] = await Promise.all([
    getStats(),
    getSeoSectionStats(),
    getImageSectionStats(),
    getWpSectionStats(),
    getActivityFeed(),
  ]);
  const activity = activityRes.events;
  const {totals, brands} = stats;
  const statusSegments = Object.entries(totals.statusCounts)
    .sort((a, b) => b[1] - a[1])
    .map(([status, value]) => ({
      key: status,
      label: DRAFT_STATUS_LABELS[status] ?? status,
      value,
      color: DRAFT_STATUS_COLORS[status] ?? C.neutral,
      href: `/drafts?status=${status}`,
    }));
  const hasPackData = brands.some(b => b.packTotal > 0);
  const hasTrend = brands.some(b => b.qualitySeries.length > 0);
  const brandsWithData = brands.filter(
    b => b.draftsTotal > 0 || b.packTotal > 0 || b.taste !== null,
  );

  // SEO states (7) and image sources (6) compare as horizontal
  // bars, not donut arcs — with that many categories, arc lengths
  // are hard to rank by eye (Codex review 23 Nov, Cleveland–McGill).
  // The small sets (draft statuses, rewrite verdicts ≤4) keep the
  // donut.
  const seoRows = SEO_STATE_ORDER.filter(
    st => (seo.stateCounts[st] ?? 0) > 0,
  ).map(st => ({
    key: st,
    label: SEO_STATE_LABELS[st] ?? st,
    value: seo.stateCounts[st],
  }));

  const imageRows = (
    [
      'library',
      'searched',
      'generated',
      'existing_wp',
      'client',
      'needs_generation',
    ] as const
  )
    .filter(k => images.slotCounts[k] > 0)
    .map(k => ({
      key: k,
      label: IMAGE_SOURCE_LABELS[k] ?? k,
      value: images.slotCounts[k],
    }));

  const verdictSegments = Object.entries(wp.verdictCounts)
    .sort((a, b) => b[1] - a[1])
    .map(([verdict, value]) => ({
      key: verdict,
      label: REWRITE_VERDICT_LABELS[verdict] ?? verdict,
      value,
      color: REWRITE_VERDICT_COLORS[verdict] ?? C.neutral,
    }));

  const gradeRows = (grades: Record<string, number>, axis: string) =>
    ['2', '1', '0'].map(g => ({
      key: `${axis}-${g}`,
      label: `${axis} · điểm ${g}`,
      value: grades[g] ?? 0,
      note: `trên ${images.gradedTotal} ảnh đã chấm`,
    }));

  return (
    <VStack gap={4}>
      <VStack gap={1}>
        <Heading level={1}>Thống kê</Heading>
        <Text color="secondary" display="block">
          Chỉ tính brand thật — brand giả lập (Mộc Brew) không vào
          số liệu. Mọi con số tổng hợp từ dữ liệu core thật; mỗi
          mục hiện khi dữ liệu của chính nó có, và báo trống riêng
          khi chưa có.
        </Text>
      </VStack>

      <Card padding={4}>
        <VStack gap={3}>
          <Heading level={2}>Bản nháp theo trạng thái</Heading>
          {stats.loadError ? (
            <LoadErrorNote message={stats.loadError} />
          ) : totals.drafts > 0 ? (
            <DonutChart segments={statusSegments} unit="bản nháp" />
          ) : (
            <EmptyState
              title="Chưa có bản nháp"
              description="Chưa có bản nháp nào của brand thật."
            />
          )}
        </VStack>
      </Card>

      <Card padding={4}>
        <VStack gap={3}>
          <Heading level={2}>
            Điểm chất lượng trung bình theo brand
          </Heading>
          {stats.loadError ? (
            <LoadErrorNote message={stats.loadError} />
          ) : totals.qualityCount > 0 ? (
            <HBarChart
              rows={brands.map(b => ({
                key: b.brandId,
                label: b.name,
                value: b.avgQuality,
                note:
                  b.avgQuality !== null
                    ? `trung bình lần chạy cuối của ${b.qualityCount} bài`
                    : undefined,
                href: `/drafts?brand=${b.brandId}`,
              }))}
            />
          ) : (
            <EmptyState
              title="Chưa có điểm chất lượng"
              description="Chưa bài nào chạy cổng kèm báo cáo chất lượng ở lần chạy cuối."
            />
          )}
        </VStack>
      </Card>

      <Card padding={4}>
        <VStack gap={3}>
          <Heading level={2}>Chất lượng theo lần chạy cổng</Heading>
          <Text color="secondary" display="block">
            Core ghi dấu thời gian (ran_at) cho mỗi lần chạy cổng
            mới, nên khi có lần chạy đã ghi dấu, biểu đồ dùng trục
            thời gian thật cho các lần chạy đó. Các lần chạy cũ chưa
            có dấu thời gian không được gán thời gian thay thế:
            chúng giữ cách trình bày theo thứ tự lần chạy, và không
            đặt lên trục thời gian.
          </Text>
          {stats.loadError ? (
            <LoadErrorNote message={stats.loadError} />
          ) : hasTrend ? (
            brands
              .filter(b => b.qualitySeries.length > 0)
              .map(b => (
                <VStack key={b.brandId} gap={1}>
                  <Heading level={3}>{b.name}</Heading>
                  <QualityTrend
                    series={b.qualitySeries.map(s => ({
                      key: s.draftId,
                      label: s.title,
                      points: s.points,
                    }))}
                  />
                </VStack>
              ))
          ) : (
            <EmptyState
              title="Chưa có lần chạy cổng nào kèm điểm"
              description="Chưa bài nào của brand thật chạy cổng kèm báo cáo chất lượng."
            />
          )}
        </VStack>
      </Card>

      <Card padding={4}>
        <VStack gap={3}>
          <Heading level={2}>Tiến độ gói nghiên cứu</Heading>
          {stats.loadError ? (
            <LoadErrorNote message={stats.loadError} />
          ) : hasPackData ? (
            <StackedSegments
              rows={brands.map(b => ({
                brandId: b.brandId,
                name: b.name,
                byStatus: b.packByStatus,
                total: b.packTotal,
              }))}
            />
          ) : (
            <EmptyState
              title="Chưa có gói nghiên cứu"
              description="Chưa brand thật nào có mục nghiên cứu trong gói."
            />
          )}
        </VStack>
      </Card>

      <Card padding={4}>
        <VStack gap={3}>
          <Heading level={2}>Nghiên cứu SEO 5 nguồn</Heading>
          {seo.loadError ? (
            <LoadErrorNote message={seo.loadError} />
          ) : seo.profiles.length > 0 ? (
            <>
              <HBarChart
                rows={seoRows}
                max={Math.max(seo.profiles.length, 1)}
                decimals={0}
                nullNote="Chưa có dữ liệu."
              />
              <LabeledBar
                label="Nguồn đã đọc (gồm đọc một phần)"
                value={seo.totalRead}
                max={Math.max(seo.totalRequired, 1)}
                valueText={`${seo.totalRead}/${seo.totalRequired} nguồn`}
                variant="accent"
              />
              <LabeledBar
                label="Trong đó đọc đầy đủ"
                value={seo.totalFullRead}
                max={Math.max(seo.totalRequired, 1)}
                valueText={`${seo.totalFullRead}/${seo.totalRequired} nguồn đọc đầy đủ`}
                variant="success"
              />
              <VStack gap={0.5}>
                {seo.profiles.map(p => (
                  <Text key={p.draftId} type="supporting" display="block">
                    <Link href={`/drafts/${p.draftId}`}>{p.title}</Link>
                    {' — từ khóa “'}
                    {p.keyword}
                    {'” · '}
                    {SEO_STATE_LABELS[p.state] ?? p.state}
                    {` · đã đọc ${p.readCount}/${p.required} (đầy đủ ${p.fullReadCount})`}
                  </Text>
                ))}
              </VStack>
            </>
          ) : (
            <EmptyState
              title="Chưa có hồ sơ SEO nào"
              description="Luồng SEO 5 nguồn chưa chạy trên bài nào của brand thật — trial chưa bắt đầu. Khi có hồ sơ, mục này sẽ hiện trạng thái và độ đủ nguồn."
            />
          )}
        </VStack>
      </Card>

      <Card padding={4}>
        <VStack gap={3}>
          <Heading level={2}>Ảnh</Heading>
          {images.loadError ? (
            <LoadErrorNote message={images.loadError} />
          ) : images.slotsTotal > 0 || images.libraryTotal > 0 ? (
            <>
              {images.slotsTotal > 0 && (
                <>
                  <Heading level={3}>
                    Vị trí ảnh theo nguồn ({images.slotsTotal} vị trí)
                  </Heading>
                  <HBarChart
                    rows={imageRows}
                    max={Math.max(images.slotsTotal, 1)}
                    decimals={0}
                    nullNote="Chưa có dữ liệu."
                  />
                </>
              )}
              {images.gradedTotal > 0 && (
                <>
                  <Heading level={3}>
                    Điểm vision ({images.gradedTotal} ảnh đã chấm)
                  </Heading>
                  <HBarChart
                    rows={[
                      ...gradeRows(images.contentGrades, 'Nội dung'),
                      ...gradeRows(images.styleGrades, 'Văn phong'),
                    ]}
                    max={images.gradedTotal}
                    decimals={0}
                  />
                </>
              )}
              {images.libraryTotal > 0 && (
                <VStack gap={0.5}>
                  <Heading level={3}>
                    Thư viện ảnh ({images.libraryTotal} ảnh)
                  </Heading>
                  {images.library
                    .filter(l => l.total > 0)
                    .map(l => (
                      <Text
                        key={l.brandId}
                        type="supporting"
                        display="block">
                        <Link href={`/brands/${l.brandId}/images`}>
                          {l.name}
                        </Link>
                        {` — ${l.total} ảnh (`}
                        {Object.entries(l.bySource)
                          .map(([s, n]) => `${s}: ${n}`)
                          .join(', ')}
                        {')'}
                      </Text>
                    ))}
                </VStack>
              )}
            </>
          ) : (
            <EmptyState
              title="Chưa có dữ liệu ảnh"
              description="Chưa bài nào của brand thật có kế hoạch ảnh và thư viện còn trống."
            />
          )}
        </VStack>
      </Card>

      <Card padding={4}>
        <VStack gap={3}>
          <Heading level={2}>Bài WordPress đã nhập</Heading>
          {wp.loadError ? (
            <LoadErrorNote message={wp.loadError} />
          ) : wp.imports.length > 0 ? (
            <>
              <DonutChart segments={verdictSegments} unit="bài nhập" />
              <HBarChart
                rows={[
                  {
                    key: 'cov-full',
                    label: 'Độ phủ đầy đủ (1.00)',
                    value: wp.coverageFull,
                  },
                  {
                    key: 'cov-high',
                    label: 'Độ phủ cao (0.97–0.99)',
                    value: wp.coverageHigh,
                  },
                  {
                    key: 'cov-low',
                    label: 'Độ phủ thấp (< 0.97)',
                    value: wp.coverageLow,
                  },
                  {
                    key: 'cov-unknown',
                    label: 'Chưa rõ độ phủ',
                    value: wp.coverageUnknown,
                  },
                ]}
                max={wp.imports.length}
                decimals={0}
              />
              <Text display="block">
                Đã xuất bản nháp liên kết: {wp.linkedExports}/
                {wp.imports.length} bài.
              </Text>
              <VStack gap={0.5}>
                {wp.imports.map(i => (
                  <Text key={i.draftId} type="supporting" display="block">
                    <Link href={`/drafts/${i.draftId}`}>{i.title}</Link>
                    {` — verdict: ${REWRITE_VERDICT_LABELS[i.verdict] ?? i.verdict}`}
                    {i.coverage !== null
                      ? ` · độ phủ ${i.coverage.toFixed(3)}${i.lowCoverage ? ' (thấp)' : ''}`
                      : ' · độ phủ chưa rõ'}
                    {i.exportedPostId !== null
                      ? ` · đã xuất #${i.exportedPostId}`
                      : ''}
                  </Text>
                ))}
              </VStack>
            </>
          ) : (
            <EmptyState
              title="Chưa nhập bài WordPress nào"
              description="Chưa có bài cũ nào được nhập từ WordPress cho brand thật."
            />
          )}
        </VStack>
      </Card>

      <Card padding={4}>
        <VStack gap={3}>
          <Heading level={2}>Hoạt động theo thời gian</Heading>
          <Text color="secondary" display="block">
            Dựa trên các mốc thời gian core đã lưu: nhập và xuất
            WordPress, kiểm toán bài gốc, chấm vision, verdict gu,
            quyết định gói nghiên cứu, hồ sơ SEO, lần cập nhật bản
            nháp và lần chạy cổng đã ghi dấu ran_at. Lần chạy cổng
            cũ chưa có dấu thời gian thì không xuất hiện ở đây.
          </Text>
          {activityRes.loadError ? (
            <LoadErrorNote message={activityRes.loadError} />
          ) : activity.length > 0 ? (
            <ActivityFeed events={activity} />
          ) : (
            <EmptyState
              title="Chưa có hoạt động nào được ghi"
              description="Chưa sự kiện nào của brand thật mang mốc thời gian trong core."
            />
          )}
        </VStack>
      </Card>

      <Card padding={4}>
        <VStack gap={3}>
          <Heading level={2}>
            Số liệu bên ngoài — click, hiển thị, thứ hạng, chuyển đổi
          </Heading>
          <Text color="secondary" display="block">
            Chưa có nguồn dữ liệu nào được kết nối cho các số liệu
            này. Nguồn dự kiến là Google Search Console; khi được
            nối, biểu đồ sẽ vẽ từ dữ liệu thật. Hiện tại mục này
            không hiển thị con số thay thế nào.
          </Text>
        </VStack>
      </Card>

      {brandsWithData.length > 0 && (
        <VStack gap={2}>
          <Heading level={2}>Từng brand</Heading>
          <Grid columns={{minWidth: 340, max: 3}} gap={4}>
            {brandsWithData.map(b => (
              <Card key={b.brandId} padding={4}>
                <VStack gap={3}>
                  <Heading level={3}>{b.name}</Heading>
                  <HStack gap={4}>
                    <VStack gap={0}>
                      <Heading level={2}>{b.draftsTotal}</Heading>
                      <Text type="supporting" color="secondary">
                        bản nháp
                      </Text>
                    </VStack>
                    <VStack gap={0}>
                      <Heading level={2}>
                        {b.avgQuality !== null
                          ? b.avgQuality.toFixed(1)
                          : '—'}
                      </Heading>
                      <Text type="supporting" color="secondary">
                        điểm chất lượng TB
                      </Text>
                    </VStack>
                    <VStack gap={0}>
                      <Heading level={2}>{b.wpExports}</Heading>
                      <Text type="supporting" color="secondary">
                        đã xuất WordPress
                      </Text>
                    </VStack>
                  </HStack>
                  {b.gatedDrafts > 0 && (
                    <LabeledBar
                      label="Tỉ lệ qua cổng"
                      value={b.latestPassed}
                      max={b.gatedDrafts}
                      valueText={`Qua cổng ${b.latestPassed}/${b.gatedDrafts} bài đã chạy cổng`}
                      variant="success"
                    />
                  )}
                  {b.taste && (
                    <LabeledBar
                      label="Tiến độ gu viết"
                      value={Math.min(b.taste.verdicted, 3)}
                      max={3}
                      valueText={
                        b.taste.hasProfile
                          ? 'Đã có taste profile'
                          : `Gu viết: ${b.taste.verdicted}/3 verdict · ${b.taste.pending} đang chờ`
                      }
                      variant={b.taste.hasProfile ? 'success' : 'accent'}
                    />
                  )}
                </VStack>
              </Card>
            ))}
          </Grid>
        </VStack>
      )}
    </VStack>
  );
}
