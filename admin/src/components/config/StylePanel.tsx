'use client';

import {useState} from 'react';
import {useRouter} from 'next/navigation';
import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Selector} from '@astryxdesign/core/Selector';
import {Heading, Text} from '@astryxdesign/core/Text';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import type {
  BrandVoiceComparison,
  StyleAnalysis,
  StyleFingerprint,
  StyleMatchResult,
  StyleProfile,
  StyleProfileSummary,
} from '@/lib/core/tools';
import {errorOf, postJson} from '@/lib/ui';
import {ConfirmDeleteButton} from '@/components/ConfirmDeleteButton';

/**
 * Style profiles for one brand, in one panel:
 * - the brand's stored profiles (fingerprint + distilled traits;
 *   excerpts are never stored from this UI — no toggle exists),
 * - paste samples → analyze_style → save_style_profile,
 * - style_match quick-check of a pasted paragraph (advisory),
 * - two stored profiles' headline numbers side by side,
 * - compare_brand_voice over two fetched sites (the core tool's
 *   own compare mode: my site vs a competitor).
 */

const METRICS: Array<{
  key: string;
  label: string;
  get: (fp: StyleFingerprint) => number | undefined;
  format?: (v: number) => string;
}> = [
  {key: 'median', label: 'Độ dài câu — trung vị (từ)', get: fp => fp.sentence_len?.median},
  {key: 'stdev', label: 'Độ biến thiên câu (stdev)', get: fp => fp.sentence_len?.stdev},
  {
    key: 'short',
    label: 'Tỉ lệ câu ngắn',
    get: fp => fp.short_sentence_share,
    format: v => `${Math.round(v * 100)}%`,
  },
  {key: 'first', label: 'Ngôi thứ nhất /1.000 từ', get: fp => fp.first_person_rate},
  {key: 'reader', label: 'Xưng hô người đọc /1.000 từ', get: fp => fp.reader_rate},
  {key: 'numbers', label: 'Mật độ con số /1.000 từ', get: fp => fp.number_density},
  {key: 'ttr', label: 'Đa dạng từ vựng (TTR)', get: fp => fp.type_token_ratio},
  {key: 'questions', label: 'Câu hỏi /1.000 từ', get: fp => fp.question_rate},
  {key: 'excl', label: 'Câu cảm thán /1.000 từ', get: fp => fp.exclamation_rate},
];

function fmt(m: (typeof METRICS)[number], fp: StyleFingerprint): string {
  const v = m.get(fp);
  if (v == null || !Number.isFinite(v)) return '—';
  return m.format ? m.format(v) : String(Math.round(v * 100) / 100);
}

function FingerprintNumbers({fp}: {fp: StyleFingerprint}) {
  return (
    <VStack gap={1}>
      {METRICS.map(m => (
        <Text key={m.key} display="block">
          {m.label}: <strong>{fmt(m, fp)}</strong>
        </Text>
      ))}
    </VStack>
  );
}

function StaleWarning({profile}: {profile: StyleProfile}) {
  if (!profile.fingerprint_stale) return null;
  const s = profile.fingerprint_stale;
  return (
    <Banner
      status="warning"
      title="Fingerprint đã cũ"
      description={`Fingerprint này được tính bằng thuật toán v${s.from_version ?? '?'} (hiện tại v${s.to_version ?? '?'}${s.reason ? ` — ${s.reason}` : ''}). Điểm đối chiếu vẫn dùng được nhưng nên dựng lại profile từ mẫu gốc để chính xác.`}
    />
  );
}

export function StylePanel({
  brandId,
  summaries,
}: {
  brandId: string;
  summaries: StyleProfileSummary[];
}) {
  const router = useRouter();
  const own = summaries.filter(s => s.brand_id === brandId);
  const options = summaries.map(s => ({
    value: s.id,
    label:
      s.brand_id === brandId ? s.name : `${s.name} (${s.brand_id})`,
  }));

  const [selectedId, setSelectedId] = useState(own[0]?.id ?? '');
  const [profile, setProfile] = useState<StyleProfile | null>(null);
  const [compareA, setCompareA] = useState('');
  const [compareB, setCompareB] = useState('');
  const [pair, setPair] = useState<{
    a: StyleProfile;
    b: StyleProfile;
  } | null>(null);

  const [samples, setSamples] = useState<string[]>(['', '', '']);
  const [newName, setNewName] = useState('');
  const [analysis, setAnalysis] = useState<StyleAnalysis | null>(null);

  const [matchText, setMatchText] = useState('');
  const [match, setMatch] = useState<StyleMatchResult | null>(null);

  const [urlA, setUrlA] = useState('');
  const [urlB, setUrlB] = useState('');
  const [voiceCmp, setVoiceCmp] = useState<BrandVoiceComparison | null>(
    null,
  );

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const run = async <T,>(
    path: string,
    body: Record<string, unknown>,
  ): Promise<T | null> => {
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const res = await postJson(path, body);
      const err = errorOf(res);
      if (err) {
        setError(err);
        return null;
      }
      return res as T;
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
      return null;
    } finally {
      setBusy(false);
    }
  };

  const loadProfile = async (id: string) => {
    setSelectedId(id);
    if (!id) return;
    const p = await run<StyleProfile>('/api/style/profile', {
      profileId: id,
    });
    if (p) setProfile(p);
  };

  const loadPair = async (a: string, b: string) => {
    if (!a || !b) return;
    const pa = await run<StyleProfile>('/api/style/profile', {
      profileId: a,
    });
    if (!pa) return;
    const pb = await run<StyleProfile>('/api/style/profile', {
      profileId: b,
    });
    if (pb) setPair({a: pa, b: pb});
  };

  const filledSamples = samples.map(s => s.trim()).filter(Boolean);

  return (
    <VStack gap={4}>
      {error && (
        <Banner status="error" title="Core báo lỗi" description={error} />
      )}
      {notice && (
        <Banner status="success" title="Xong" description={notice} />
      )}

      <VStack gap={2}>
        <Heading level={3}>Profile của brand</Heading>
        {own.length === 0 ? (
          <Text color="secondary" display="block">
            Brand này chưa có style profile nào. Dựng mới từ mẫu văn
            ở mục dưới.
          </Text>
        ) : (
          <Text color="secondary" display="block">
            {own.length} profile đã lưu cho brand này.
          </Text>
        )}
        <Selector
          label="Chọn profile"
          options={options}
          value={selectedId || null}
          hasClear
          placeholder="Chọn một style profile"
          onChange={v => void loadProfile(v ?? '')}
        />
        {profile && (
          <VStack gap={2}>
            <StaleWarning profile={profile} />
            <HStack gap={2}>
              <Badge
                label={`${profile.created_from?.sample_count ?? '—'} mẫu · ${profile.created_from?.total_words ?? '—'} từ`}
                variant="neutral"
              />
              {profile.algorithm_version != null && (
                <Badge
                  label={`Thuật toán v${profile.algorithm_version}`}
                  variant="neutral"
                />
              )}
            </HStack>
            {profile.fingerprint && (
              <FingerprintNumbers fp={profile.fingerprint} />
            )}
            {profile.qualitative?.stance && (
              <Text display="block">
                <strong>Thế đứng:</strong> {profile.qualitative.stance}
              </Text>
            )}
            {(profile.consistency_warnings ?? []).map((w, i) => (
              <Text key={i} color="secondary" display="block">
                ⚠ {w}
              </Text>
            ))}
            <ConfirmDeleteButton
              label="Xóa profile này"
              title="Xóa style profile?"
              description={
                `Xóa vĩnh viễn style profile “${profile.name}” (${profile.id}) khỏi core. ` +
                'Core sẽ TỪ CHỐI nếu profile đang được kho văn phong tham chiếu ' +
                'hoặc đang là profile gu (taste) của một brand — lỗi từ chối hiện nguyên văn.'
              }
              path="/api/style/delete"
              body={{profileId: profile.id}}
              onDone={() => {
                setProfile(null);
                setSelectedId('');
                router.refresh();
              }}
            />
          </VStack>
        )}
      </VStack>

      <VStack gap={2}>
        <Heading level={3}>Đối chiếu nhanh (style_match)</Heading>
        <TextArea
          label="Đoạn văn cần đối chiếu với profile đang chọn"
          value={matchText}
          onChange={setMatchText}
        />
        <HStack gap={2}>
          <Button
            label="Đối chiếu"
            variant="secondary"
            isDisabled={busy || !selectedId || !matchText.trim()}
            onClick={async () => {
              const r = await run<StyleMatchResult>('/api/style/match', {
                text: matchText,
                profileId: selectedId,
              });
              if (r) setMatch(r);
            }}
          />
        </HStack>
        {match && (
          <VStack gap={1}>
            <Text display="block">
              Điểm gần giọng: <strong>{Math.round(match.score)}/100</strong>{' '}
              (chỉ tham khảo — không chặn cổng)
            </Text>
            {match.fingerprint_warning && (
              <Banner
                status="warning"
                title="Fingerprint đã cũ"
                description={match.fingerprint_warning}
              />
            )}
            {match.metrics.map(m => (
              <Text key={m.metric} display="block">
                {m.within_range ? '✓' : '✗'} {m.metric}: văn{' '}
                {Math.round(m.draft_value * 100) / 100} · profile{' '}
                {Math.round(m.profile_value * 100) / 100}
                {m.reliability === 'low' ? ' (độ tin cậy thấp — văn ngắn)' : ''}
              </Text>
            ))}
            {match.advice.map((a, i) => (
              <Text key={i} color="secondary" display="block">
                → {a}
              </Text>
            ))}
          </VStack>
        )}
      </VStack>

      <VStack gap={2}>
        <Heading level={3}>Dựng profile từ mẫu văn</Heading>
        <Text color="secondary" display="block">
          Dán 3+ đoạn văn mẫu. Profile chỉ lưu số đo + đặc điểm đã
          chưng cất — không lưu trích đoạn của người khác.
        </Text>
        {samples.map((s, i) => (
          <TextArea
            key={i}
            label={`Mẫu ${i + 1}`}
            value={s}
            onChange={v =>
              setSamples(prev => prev.map((x, j) => (j === i ? v : x)))
            }
          />
        ))}
        <HStack gap={2}>
          <Button
            label="Thêm mẫu"
            variant="ghost"
            onClick={() => setSamples(prev => [...prev, ''])}
          />
          <Button
            label="Đo thử (chưa lưu)"
            variant="secondary"
            isDisabled={busy || filledSamples.length === 0}
            onClick={async () => {
              const r = await run<StyleAnalysis>('/api/style/analyze', {
                samples: filledSamples,
              });
              if (r) setAnalysis(r);
            }}
          />
        </HStack>
        {analysis?.fingerprint && (
          <VStack gap={1}>
            <FingerprintNumbers fp={analysis.fingerprint} />
            {(analysis.consistency?.warnings ?? []).map((w, i) => (
              <Text key={i} color="secondary" display="block">
                ⚠ {w}
              </Text>
            ))}
          </VStack>
        )}
        <TextInput
          label="Tên profile mới"
          value={newName}
          onChange={setNewName}
          placeholder="vd: Giọng blog của brand"
        />
        <HStack gap={2}>
          <Button
            label="Lưu profile"
            variant="primary"
            isDisabled={busy || filledSamples.length < 3 || !newName.trim()}
            onClick={async () => {
              const r = await run<StyleProfile>('/api/style/save', {
                name: newName.trim(),
                samples: filledSamples,
                brandId,
              });
              if (r) {
                setNotice(
                  `Đã lưu profile ${r.id}. Nạp lại trang để thấy trong danh sách.`,
                );
                setProfile(r);
                setSelectedId(r.id);
              }
            }}
          />
        </HStack>
      </VStack>

      <VStack gap={2}>
        <Heading level={3}>So hai profile đã lưu</Heading>
        <HStack gap={3}>
          <Selector
            label="Profile A"
            options={options}
            value={compareA || null}
            hasClear
            placeholder="Chọn A"
            onChange={v => {
              setCompareA(v ?? '');
              void loadPair(v ?? '', compareB);
            }}
          />
          <Selector
            label="Profile B"
            options={options}
            value={compareB || null}
            hasClear
            placeholder="Chọn B"
            onChange={v => {
              setCompareB(v ?? '');
              void loadPair(compareA, v ?? '');
            }}
          />
        </HStack>
        {pair && (
          <HStack gap={4}>
            <VStack gap={1}>
              <Text display="block">
                <strong>{pair.a.name}</strong>
              </Text>
              {pair.a.fingerprint && (
                <FingerprintNumbers fp={pair.a.fingerprint} />
              )}
            </VStack>
            <VStack gap={1}>
              <Text display="block">
                <strong>{pair.b.name}</strong>
              </Text>
              {pair.b.fingerprint && (
                <FingerprintNumbers fp={pair.b.fingerprint} />
              )}
            </VStack>
          </HStack>
        )}
      </VStack>

      <VStack gap={2}>
        <Heading level={3}>So giọng hai website</Heading>
        <Text color="secondary" display="block">
          Fetch hai site (thường: site của brand vs đối thủ) và so
          giọng bằng compare_brand_voice của core.
        </Text>
        <HStack gap={3}>
          <TextInput label="URL site A" value={urlA} onChange={setUrlA} />
          <TextInput label="URL site B" value={urlB} onChange={setUrlB} />
        </HStack>
        <HStack gap={2}>
          <Button
            label="So sánh"
            variant="secondary"
            isDisabled={busy || !urlA.trim() || !urlB.trim()}
            onClick={async () => {
              const r = await run<BrandVoiceComparison>(
                '/api/style/compare-voice',
                {urlA: urlA.trim(), urlB: urlB.trim()},
              );
              if (r) setVoiceCmp(r);
            }}
          />
        </HStack>
        {voiceCmp && (
          <VStack gap={2}>
            <Text color="secondary" display="block">
              A: {voiceCmp.labels?.a ?? urlA} ·{' '}
              {voiceCmp.corpus?.a?.words ?? '—'} từ — B:{' '}
              {voiceCmp.labels?.b ?? urlB} ·{' '}
              {voiceCmp.corpus?.b?.words ?? '—'} từ · Claim nhất-quán
              chưa bằng chứng: A {voiceCmp.claims?.a ?? '—'} / B{' '}
              {voiceCmp.claims?.b ?? '—'}
            </Text>
            <HStack gap={4}>
              {voiceCmp.fingerprint?.a && (
                <VStack gap={1}>
                  <Text display="block">
                    <strong>Site A</strong>
                  </Text>
                  <FingerprintNumbers fp={voiceCmp.fingerprint.a} />
                </VStack>
              )}
              {voiceCmp.fingerprint?.b && (
                <VStack gap={1}>
                  <Text display="block">
                    <strong>Site B</strong>
                  </Text>
                  <FingerprintNumbers fp={voiceCmp.fingerprint.b} />
                </VStack>
              )}
            </HStack>
            {(voiceCmp.gaps ?? []).map((g, i) => (
              <Text key={i} display="block">
                • {g}
              </Text>
            ))}
          </VStack>
        )}
      </VStack>
    </VStack>
  );
}
