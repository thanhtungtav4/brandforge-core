'use client';

import {useState} from 'react';
import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Slider} from '@astryxdesign/core/Slider';
import {Text} from '@astryxdesign/core/Text';
import {RadarChart} from '@/components/charts/RadarChart';
import {C, SERIES} from '@/components/charts/palette';
import type {
  QualityProfile,
  QualityProfileSummary,
} from '@/lib/core/tools';
import {errorOf, postJson} from '@/lib/ui';
import {ConfirmDeleteButton} from '@/components/ConfirmDeleteButton';

/**
 * Quality Profile editor — the settled setup design: a 100-point
 * budget bar across the core's 7 axes. Weights are the ONLY thing
 * this UI edits, and only through save_quality_profile; floors and
 * pass_total are the core's design constants, read from the
 * profile and displayed (as markers + the radar's second series),
 * never editable and never copied into the UI as literals.
 *
 * Profiles are PER FORMAT in the core (not per brand): the chips
 * switch format, each loading that format's preset or, by id, a
 * saved custom. The gate uses a format's PRESET unless a draft /
 * gate call names a custom id — the panel says so where it saves.
 */

export const AXIS_ORDER = [
  'facts',
  'voice',
  'clarity',
  'coherence',
  'seo',
  'persuasion',
  'depth',
] as const;

/** Axis labels — presentation text mirroring the core's AXES
 * labels; every NUMBER on this panel comes from the core. */
const AXIS_LABELS: Record<string, string> = {
  facts: 'Sự thật & bằng chứng',
  voice: 'Giọng brand & văn phong',
  clarity: 'Dễ hiểu',
  coherence: 'Mạch lạc & cấu trúc',
  seo: 'SEO / được tìm thấy',
  persuasion: 'Thuyết phục & CTA',
  depth: 'Độ gốc & chiều sâu',
};

const AXIS_SHORT: Record<string, string> = {
  facts: 'Sự thật',
  voice: 'Giọng',
  clarity: 'Dễ hiểu',
  coherence: 'Mạch lạc',
  seo: 'SEO',
  persuasion: 'Thuyết phục',
  depth: 'Chiều sâu',
};

/** Core validation bounds for one axis' weight, from the
 * save_quality_profile contract (each weight within [2, 45]). */
const AXIS_MIN = 2;
const AXIS_MAX = 45;

/**
 * Move one axis to `value` and rebalance the others so the total
 * stays exactly 100: the delta is spread proportionally to the
 * other axes' current weights, clamped to the core's per-axis
 * bounds, with any rounding residue settled on the largest other
 * axis. If the bounds make the move impossible the axis stops at
 * the reachable value — the total never leaves 100.
 */
export function rebalance(
  weights: Record<string, number>,
  key: string,
  value: number,
): Record<string, number> {
  const next = {...weights};
  const others = AXIS_ORDER.filter(k => k !== key);
  const othersSum = others.reduce((s, k) => s + (next[k] ?? 0), 0);
  const target = Math.max(
    AXIS_MIN,
    Math.min(AXIS_MAX, Math.round(value)),
  );
  let delta = target - (next[key] ?? 0);
  // The others must absorb -delta within their bounds.
  const absorbableDown = others.reduce(
    (s, k) => s + Math.max(0, (next[k] ?? 0) - AXIS_MIN),
    0,
  );
  const absorbableUp = others.reduce(
    (s, k) => s + Math.max(0, AXIS_MAX - (next[k] ?? 0)),
    0,
  );
  if (delta > absorbableDown) delta = absorbableDown;
  if (-delta > absorbableUp) delta = -absorbableUp;
  next[key] = (next[key] ?? 0) + delta;
  let remaining = -delta;
  if (remaining !== 0 && othersSum > 0) {
    const shares = others.map(k => {
      const raw = (remaining * (weights[k] ?? 0)) / othersSum;
      return {k, give: Math.trunc(raw)};
    });
    let distributed = shares.reduce((s, x) => s + x.give, 0);
    for (const {k, give} of shares) {
      next[k] = Math.max(
        AXIS_MIN,
        Math.min(AXIS_MAX, (next[k] ?? 0) + give),
      );
    }
    distributed = others.reduce(
      (s, k) => s + (next[k] - (weights[k] ?? 0)),
      0,
    );
    remaining -= distributed;
    // Settle the residue one point at a time on the largest axes.
    const bySize = [...others].sort(
      (a, b) => (next[b] ?? 0) - (next[a] ?? 0),
    );
    let guard = 0;
    while (remaining !== 0 && guard++ < 200) {
      const step = Math.sign(remaining);
      const k = bySize.find(
        cand =>
          (next[cand] ?? 0) + step >= AXIS_MIN &&
          (next[cand] ?? 0) + step <= AXIS_MAX,
      );
      if (!k) break;
      next[k] += step;
      remaining -= step;
    }
  }
  return next;
}

function BudgetBar({weights}: {weights: Record<string, number>}) {
  const total = AXIS_ORDER.reduce((s, k) => s + (weights[k] ?? 0), 0);
  return (
    <svg
      width="100%"
      height={26}
      viewBox="0 0 680 26"
      preserveAspectRatio="none"
      role="img"
      aria-label={`Ngân sách 100 điểm: ${AXIS_ORDER.map(k => `${AXIS_SHORT[k]} ${weights[k] ?? 0}`).join(', ')}`}>
      {AXIS_ORDER.map((k, i) => {
        const w = ((weights[k] ?? 0) / Math.max(total, 1)) * 680;
        const x =
          (AXIS_ORDER.slice(0, i).reduce(
            (s, prev) => s + (weights[prev] ?? 0),
            0,
          ) /
            Math.max(total, 1)) *
          680;
        return (
          <g key={k}>
            <rect
              x={x + 1}
              y={2}
              width={Math.max(0, w - 2)}
              height={22}
              rx={4}
              fill={SERIES[i % SERIES.length]}
            />
            <text
              x={x + w / 2}
              y={17}
              textAnchor="middle"
              fontSize={11}
              fill={C.card}>
              {weights[k] ?? 0}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

export function QualityProfilePanel({
  formats,
  initialProfile,
  initialCustoms,
}: {
  formats: string[];
  initialProfile: QualityProfile;
  initialCustoms: QualityProfileSummary[];
}) {
  const [profile, setProfile] = useState<QualityProfile>(initialProfile);
  const [format, setFormat] = useState(initialProfile.format);
  const [weights, setWeights] = useState<Record<string, number>>(
    {...initialProfile.weights},
  );
  const [customs, setCustoms] =
    useState<QualityProfileSummary[]>(initialCustoms);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const total = AXIS_ORDER.reduce((s, k) => s + (weights[k] ?? 0), 0);
  const dirty =
    AXIS_ORDER.some(k => weights[k] !== profile.weights[k]) ||
    profile.source === 'preset';

  const applyProfile = (p: QualityProfile) => {
    setProfile(p);
    setFormat(p.format);
    setWeights({...p.weights});
  };

  const load = async (formatOrId: string, verb: string) => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await postJson('/api/quality-profile', {formatOrId});
      const err = errorOf(res);
      if (err) setError(err);
      else {
        applyProfile(res as unknown as QualityProfile);
        setNotice(verb);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const refreshCustoms = async () => {
    try {
      const res = await postJson('/api/quality-profile/list', {});
      if (!errorOf(res)) {
        setCustoms(
          (res as unknown as {profiles: QualityProfileSummary[]})
            .profiles ?? [],
        );
      }
    } catch {
      // The list is a convenience pick-list; a failed refresh
      // keeps the last known list rather than failing the save.
    }
  };

  const save = async () => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await postJson('/api/quality-profile/save', {
        format,
        weights,
      });
      const err = errorOf(res);
      if (err) setError(err);
      else {
        const saved = res as unknown as QualityProfile;
        applyProfile(saved);
        setNotice(
          `Đã lưu hồ sơ tùy chỉnh ${saved.id}. Cổng chấm mặc định ` +
            'vẫn dùng preset của định dạng — hồ sơ này được dùng ' +
            'khi lượt chấm chỉ định đúng id của nó.',
        );
        void refreshCustoms();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <VStack gap={3}>
      <HStack gap={2}>
        {formats.map(f => (
          <Button
            key={f}
            label={f}
            variant={f === format ? 'primary' : 'secondary'}
            isDisabled={busy}
            onClick={() => void load(f, `Đã nạp preset ${f}`)}
          />
        ))}
        {profile.source === 'preset' ? (
          <Badge label="Đang dùng mặc định của core" variant="neutral" />
        ) : (
          <Badge label={`Tùy chỉnh · ${profile.id}`} variant="info" />
        )}
      </HStack>

      <Text color="secondary" display="block">
        Tổng điểm đạt tối thiểu (pass_total): {profile.pass_total} ·
        Sàn từng trục do core giữ — hiển thị để đối chiếu, không sửa
        tại đây. Tiêu chí cứng (sự thật sai, từ cấm, claim trái luật)
        nằm ngoài trọng số, không đánh đổi được.
      </Text>

      <BudgetBar weights={weights} />

      <HStack gap={4}>
        <VStack gap={2}>
          {AXIS_ORDER.map(k => (
            <HStack key={k} gap={3}>
              <Text display="block">
                {AXIS_LABELS[k]} · sàn {profile.floors[k] ?? '—'}
              </Text>
              <Slider
                label={AXIS_LABELS[k]}
                isLabelHidden
                value={weights[k] ?? 0}
                min={AXIS_MIN}
                max={AXIS_MAX}
                step={1}
                valueDisplay="text"
                onChange={(v: number | [number, number]) =>
                  setWeights(w =>
                    rebalance(w, k, typeof v === 'number' ? v : v[0]),
                  )
                }
              />
            </HStack>
          ))}
          <Text color="secondary" display="block">
            Tổng: {total} / 100{total !== 100 ? ' — chưa đủ 100, chưa lưu được' : ''}
          </Text>
        </VStack>
        <RadarChart
          axes={AXIS_ORDER.map(k => AXIS_SHORT[k])}
          max={AXIS_MAX}
          series={[
            {
              name: 'Trọng số',
              values: AXIS_ORDER.map(k => weights[k] ?? 0),
              color: C.accent,
            },
            {
              name: 'Sàn',
              values: AXIS_ORDER.map(k =>
                Math.min(profile.floors[k] ?? 0, AXIS_MAX),
              ),
              color: C.warning,
            },
          ]}
        />
      </HStack>

      {error && <Banner status="error" title="Core báo lỗi" description={error} />}
      {notice && (
        <Banner status="success" title="Xong" description={notice} />
      )}

      <HStack gap={2}>
        <Button
          label="Lưu hồ sơ tùy chỉnh"
          variant="primary"
          isDisabled={busy || total !== 100 || !dirty}
          onClick={() => void save()}
        />
        <Button
          label="Nạp lại preset vào bộ sửa"
          variant="secondary"
          isDisabled={busy}
          onClick={() => void load(`preset-${format}`, 'Đã nạp lại preset')}
        />
      </HStack>

      <VStack gap={2}>
        <Text weight="semibold" display="block">
          Hồ sơ tùy chỉnh đã lưu
        </Text>
        {customs.length === 0 ? (
          <Text color="secondary" display="block">
            Chưa có hồ sơ tùy chỉnh nào — các định dạng đang dùng
            preset của core.
          </Text>
        ) : (
          <HStack gap={2} wrap="wrap">
            {customs.map(c => (
              <HStack key={c.id} gap={1} vAlign="start">
                <Button
                  label={
                    c.corrupt
                      ? `${c.id} (hỏng)`
                      : `${c.id} · đạt ${c.pass_total}`
                  }
                  variant={c.id === profile.id ? 'primary' : 'secondary'}
                  isDisabled={busy || Boolean(c.corrupt)}
                  onClick={() =>
                    void load(c.id, `Đã nạp hồ sơ đã lưu ${c.id}`)
                  }
                />
                {!c.corrupt && (
                  <ConfirmDeleteButton
                    label="Xóa"
                    title="Xóa hồ sơ chất lượng tùy chỉnh?"
                    description={
                      `Xóa vĩnh viễn hồ sơ tùy chỉnh “${c.id}” khỏi core. ` +
                      'Preset gốc của định dạng không bị ảnh hưởng — chỉ bản ' +
                      'tùy chỉnh này mất. Lượt chấm nào đang chỉ định đúng id ' +
                      'này sẽ không còn tìm thấy hồ sơ.'
                    }
                    path="/api/quality-profile/delete"
                    body={{profileId: c.id}}
                    onDone={() => {
                      void refreshCustoms();
                      if (c.id === profile.id) {
                        void load(
                          profile.format,
                          `Đã xóa ${c.id} — quay về preset ${profile.format}`,
                        );
                      }
                    }}
                  />
                )}
              </HStack>
            ))}
          </HStack>
        )}
      </VStack>
    </VStack>
  );
}
