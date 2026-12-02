'use client';

import {useState} from 'react';
import {useRouter} from 'next/navigation';
import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Heading, Text} from '@astryxdesign/core/Text';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import type {BrandConfigDoc, VocabEntry} from '@/lib/core/tools';
import {errorOf, postJson} from '@/lib/ui';

/**
 * Brand Voice — live config vs brand draft, kept visually
 * distinct:
 *
 * - The server brand (moc-brew) has a LIVE config in the core's
 *   brand YAML (get_brand, read-only here) and may also have a
 *   stored brand draft.
 * - Every other brand's operative config IS its stored brand
 *   draft: the gate path resolves brief.brand_id → that draft, so
 *   the panel presents it as the working config, with its
 *   review_status shown — never dressed up as "approved".
 *
 * The editor edits the DRAFT document's fields in a structured
 * form (no raw YAML). Saving goes through the core's
 * update_brand_draft (round 9) with a patch of ONLY the fields
 * the user changed — the core merges the patch into the stored
 * draft and preserves everything unnamed (inferred_fields
 * stamps, review_status) exactly.
 */

function lines(value: string[] | undefined): string {
  return (value ?? []).join('\n');
}

function parseLines(text: string): string[] {
  return text
    .split('\n')
    .map(s => s.trim())
    .filter(Boolean);
}

/** Vocabulary entries come in two live shapes: plain strings
 * (hand-written configs) and extractor objects
 * ({term, count, instead_of}). Rendering must read the term, never
 * stringify the object — the old join() printed "[object Object]"
 * per entry on mambagiaokhoe, and a save from that text would have
 * replaced the objects with garbage strings (Codex review 23 Nov).
 * The editor's line format is `term` or `term → instead_of`;
 * parsing matches lines back to the original entries by term so
 * count (and any other stored field) round-trips exactly, and an
 * untouched field produces NO patch at all. */
export function vocabTerm(e: VocabEntry): string {
  if (typeof e === 'string') return e;
  if (e && typeof e === 'object' && typeof e.term === 'string') {
    return e.term;
  }
  return JSON.stringify(e);
}

export function vocabLine(e: VocabEntry): string {
  const term = vocabTerm(e);
  if (
    e &&
    typeof e === 'object' &&
    typeof e.instead_of === 'string' &&
    e.instead_of
  ) {
    return `${term} → ${e.instead_of}`;
  }
  return term;
}

export function vocabDisplay(e: VocabEntry): string {
  const term = vocabTerm(e);
  if (
    e &&
    typeof e === 'object' &&
    typeof e.instead_of === 'string' &&
    e.instead_of
  ) {
    return `${term} (thay cho: ${e.instead_of})`;
  }
  return term;
}

export function parseVocab(
  text: string,
  originals: VocabEntry[] | undefined,
): VocabEntry[] {
  const orig = originals ?? [];
  const objectMode = orig.some(e => e !== null && typeof e === 'object');
  return parseLines(text).map(line => {
    const idx = line.indexOf(' → ');
    const term = (idx >= 0 ? line.slice(0, idx) : line).trim();
    const instead = idx >= 0 ? line.slice(idx + 3).trim() : undefined;
    if (!objectMode) return term;
    const match = orig.find(
      e => e !== null && typeof e === 'object' && vocabTerm(e) === term,
    );
    if (match && typeof match === 'object') {
      return instead !== undefined
        ? {...match, term, instead_of: instead}
        : {...match, term};
    }
    return {term, count: 0, instead_of: instead ?? ''};
  });
}

const vocabChanged = (
  text: string,
  originals: VocabEntry[] | undefined,
): boolean =>
  JSON.stringify(parseVocab(text, originals)) !==
  JSON.stringify(originals ?? []);

function traitText(t: unknown): string {
  if (typeof t === 'string') return t;
  if (t && typeof t === 'object') {
    const o = t as Record<string, unknown>;
    const parts = [
      o.dimension,
      o.position,
      o.do ? `nên: ${o.do}` : null,
      o.dont ? `tránh: ${o.dont}` : null,
    ].filter(Boolean);
    return parts.length ? parts.join(' — ') : JSON.stringify(o);
  }
  return String(t);
}

export function VoiceDocView({doc}: {doc: BrandConfigDoc}) {
  const voice = doc.voice ?? {};
  const rules = voice.sentence_rules ?? {};
  const vocab = doc.vocabulary ?? {};
  const guard = doc.claims_and_guardrails ?? {};
  const visual = doc.visual ?? {};
  const median =
    rules.median_words_by_format?.blog ?? rules.median_words_default;
  return (
    <VStack gap={2}>
      <HStack gap={2}>
        {doc.brand?.review_status && (
          <Badge
            label={`Trạng thái duyệt: ${doc.brand.review_status}`}
            variant="warning"
          />
        )}
        {doc.brand?.source_type && (
          <Badge label={`Nguồn: ${doc.brand.source_type}`} variant="neutral" />
        )}
        {doc.brand?.simulated && (
          <Badge label="Brand giả lập" variant="neutral" />
        )}
      </HStack>
      {(voice.traits ?? []).map((t, i) => (
        <Text key={i} display="block">
          • {traitText(t)}
        </Text>
      ))}
      <Text color="secondary" display="block">
        Ngôi kể: {voice.pov ?? '—'} · Xưng hô với người đọc:{' '}
        {voice.reader_address ?? '—'} · Câu tối đa:{' '}
        {rules.max_sentence_words ?? '—'} từ
        {median ? ` · Trung vị câu (blog): ${median.join('–')} từ` : ''}
      </Text>
      {(voice.banned_terms ?? []).length > 0 && (
        <>
          <Heading level={4}>Từ cấm</Heading>
          <HStack gap={1}>
            {(voice.banned_terms ?? []).map(t => (
              <Badge key={t} label={t} variant="error" />
            ))}
          </HStack>
        </>
      )}
      {(voice.prohibited_claims ?? []).length > 0 && (
        <>
          <Heading level={4}>Claim bị cấm</Heading>
          {(voice.prohibited_claims ?? []).map((c, i) => (
            <Text key={i} display="block">
              • {c}
            </Text>
          ))}
        </>
      )}
      {(voice.formatting_rules ?? []).length > 0 && (
        <>
          <Heading level={4}>Quy tắc trình bày</Heading>
          {(voice.formatting_rules ?? []).map((r, i) => (
            <Text key={i} display="block">
              • {r}
            </Text>
          ))}
        </>
      )}
      {(vocab.use ?? []).length > 0 && (
        <Text color="secondary" display="block">
          Từ vựng ưu tiên: {(vocab.use ?? []).map(vocabDisplay).join(', ')}
        </Text>
      )}
      {(vocab.banned ?? []).length > 0 && (
        <Text color="secondary" display="block">
          Từ vựng tránh: {(vocab.banned ?? []).map(vocabDisplay).join(', ')}
        </Text>
      )}
      {(guard.requires_evidence ?? []).length > 0 && (
        <Text color="secondary" display="block">
          Claim cần bằng chứng: {(guard.requires_evidence ?? []).join('; ')}
        </Text>
      )}
      {visual.style_summary && (
        <>
          <Heading level={4}>Hình ảnh</Heading>
          <Text display="block">{visual.style_summary}</Text>
          <Text color="secondary" display="block">
            {[
              visual.medium && `Chất liệu: ${visual.medium}`,
              visual.mood && `Không khí: ${visual.mood}`,
              visual.composition && `Bố cục: ${visual.composition}`,
              (visual.palette ?? []).length > 0 &&
                `Màu: ${(visual.palette ?? []).join(', ')}`,
              (visual.avoid ?? []).length > 0 &&
                `Tránh: ${(visual.avoid ?? []).join('; ')}`,
            ]
              .filter(Boolean)
              .join(' · ')}
          </Text>
        </>
      )}
      <Text color="secondary" display="block">
        Ví dụ mẫu: {(doc.examples ?? []).length} · Ví dụ tránh:{' '}
        {(doc.anti_examples ?? []).length}
      </Text>
    </VStack>
  );
}

function DraftEditor({
  brandId,
  doc,
}: {
  brandId: string;
  doc: BrandConfigDoc;
}) {
  const voice = doc.voice ?? {};
  const rules = voice.sentence_rules ?? {};
  const vocab = doc.vocabulary ?? {};
  const visual = doc.visual ?? {};

  const [pov, setPov] = useState(voice.pov ?? '');
  const [readerAddress, setReaderAddress] = useState(
    voice.reader_address ?? '',
  );
  const [maxSentence, setMaxSentence] = useState(
    rules.max_sentence_words != null ? String(rules.max_sentence_words) : '',
  );
  const [bannedTerms, setBannedTerms] = useState(lines(voice.banned_terms));
  const [prohibitedClaims, setProhibitedClaims] = useState(
    lines(voice.prohibited_claims),
  );
  const [formattingRules, setFormattingRules] = useState(
    lines(voice.formatting_rules),
  );
  const [vocabUse, setVocabUse] = useState(
    (vocab.use ?? []).map(vocabLine).join('\n'),
  );
  const [vocabBanned, setVocabBanned] = useState(
    (vocab.banned ?? []).map(vocabLine).join('\n'),
  );
  const [styleSummary, setStyleSummary] = useState(visual.style_summary ?? '');
  const [mood, setMood] = useState(visual.mood ?? '');
  const [composition, setComposition] = useState(visual.composition ?? '');
  const [palette, setPalette] = useState(lines(visual.palette));
  const [avoid, setAvoid] = useState(lines(visual.avoid));

  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedNote, setSavedNote] = useState<string | null>(null);

  const sameLines = (a: string, b: string[] | undefined) =>
    lines(parseLines(a)) === lines(b);

  /** The patch names ONLY the fields the user actually changed —
   * the core merges it into the stored draft and preserves every
   * unnamed field exactly. An emptied field is sent as an
   * explicit null / empty list, which the core applies as a
   * deliberate clear, never as "unchanged". */
  const buildPatch = (): Record<string, unknown> => {
    const patch: Record<string, unknown> = {};
    const voicePatch: Record<string, unknown> = {};
    if (pov !== (voice.pov ?? '')) voicePatch.pov = pov;
    if (readerAddress !== (voice.reader_address ?? '')) {
      voicePatch.reader_address = readerAddress || null;
    }
    const initialMax =
      rules.max_sentence_words != null
        ? String(rules.max_sentence_words)
        : '';
    if (maxSentence !== initialMax) {
      const maxN = Number(maxSentence);
      voicePatch.sentence_rules = {
        max_sentence_words:
          maxSentence.trim() && Number.isFinite(maxN) ? maxN : null,
      };
    }
    if (!sameLines(bannedTerms, voice.banned_terms)) {
      voicePatch.banned_terms = parseLines(bannedTerms);
    }
    if (!sameLines(prohibitedClaims, voice.prohibited_claims)) {
      voicePatch.prohibited_claims = parseLines(prohibitedClaims);
    }
    if (!sameLines(formattingRules, voice.formatting_rules)) {
      voicePatch.formatting_rules = parseLines(formattingRules);
    }
    if (Object.keys(voicePatch).length > 0) patch.voice = voicePatch;
    const vocabPatch: Record<string, unknown> = {};
    if (vocabChanged(vocabUse, vocab.use)) {
      vocabPatch.use = parseVocab(vocabUse, vocab.use);
    }
    if (vocabChanged(vocabBanned, vocab.banned)) {
      vocabPatch.banned = parseVocab(vocabBanned, vocab.banned);
    }
    if (Object.keys(vocabPatch).length > 0) patch.vocabulary = vocabPatch;
    const visualPatch: Record<string, unknown> = {};
    if (styleSummary !== (visual.style_summary ?? '')) {
      visualPatch.style_summary = styleSummary;
    }
    if (mood !== (visual.mood ?? '')) visualPatch.mood = mood;
    if (composition !== (visual.composition ?? '')) {
      visualPatch.composition = composition;
    }
    if (!sameLines(palette, visual.palette)) {
      visualPatch.palette = parseLines(palette);
    }
    if (!sameLines(avoid, visual.avoid)) {
      visualPatch.avoid = parseLines(avoid);
    }
    if (Object.keys(visualPatch).length > 0) patch.visual = visualPatch;
    return patch;
  };

  const patch = buildPatch();
  const hasChanges = Object.keys(patch).length > 0;

  const save = async () => {
    setBusy(true);
    setError(null);
    setSavedNote(null);
    try {
      const res = await postJson('/api/brands/brand-draft', {
        brandId,
        patch,
      });
      const err = errorOf(res);
      if (err) {
        setError(err);
      } else {
        const updated = (res as {updated_fields?: string[]})
          .updated_fields;
        setSavedNote(
          `Đã lưu vào bản nháp brand${updated?.length ? ` — mục đã cập nhật: ${updated.join(', ')}` : ''}. Các trường không sửa được giữ nguyên.`,
        );
        router.refresh();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <VStack gap={3}>
      <HStack gap={3}>
        <TextInput label="Ngôi kể (pov)" value={pov} onChange={setPov} />
        <TextInput
          label="Xưng hô với người đọc"
          value={readerAddress}
          onChange={setReaderAddress}
        />
        <TextInput
          label="Số từ tối đa mỗi câu"
          value={maxSentence}
          onChange={setMaxSentence}
        />
      </HStack>
      <TextArea
        label="Từ cấm (mỗi dòng một từ)"
        value={bannedTerms}
        onChange={setBannedTerms}
      />
      <TextArea
        label="Claim bị cấm (mỗi dòng một claim)"
        value={prohibitedClaims}
        onChange={setProhibitedClaims}
      />
      <TextArea
        label="Quy tắc trình bày (mỗi dòng một quy tắc)"
        value={formattingRules}
        onChange={setFormattingRules}
      />
      <TextArea
        label="Từ vựng ưu tiên (mỗi dòng một từ; “từ → từ thay thế” nếu có)"
        value={vocabUse}
        onChange={setVocabUse}
      />
      <TextArea
        label="Từ vựng tránh (mỗi dòng một từ; “từ → từ thay thế” nếu có)"
        value={vocabBanned}
        onChange={setVocabBanned}
      />
      <TextInput
        label="Tóm tắt phong cách ảnh"
        value={styleSummary}
        onChange={setStyleSummary}
      />
      <HStack gap={3}>
        <TextInput label="Không khí ảnh" value={mood} onChange={setMood} />
        <TextInput
          label="Bố cục ảnh"
          value={composition}
          onChange={setComposition}
        />
      </HStack>
      <TextArea
        label="Bảng màu (mỗi dòng một màu)"
        value={palette}
        onChange={setPalette}
      />
      <TextArea
        label="Ảnh cần tránh (mỗi dòng một mục)"
        value={avoid}
        onChange={setAvoid}
      />
      {savedNote && (
        <Banner status="success" title="Đã lưu" description={savedNote} />
      )}
      {error && (
        <Banner status="error" title="Chưa lưu được" description={error} />
      )}
      <HStack gap={2}>
        <Button
          label={
            hasChanges
              ? 'Lưu bản nháp brand'
              : 'Chưa có thay đổi nào để lưu'
          }
          variant="primary"
          isDisabled={busy || !hasChanges}
          onClick={() => void save()}
        />
      </HStack>
    </VStack>
  );
}

export function BrandVoicePanel({
  brandId,
  isServerBrand,
  liveDoc,
  liveError,
  draftDoc,
  draftError,
}: {
  brandId: string;
  isServerBrand: boolean;
  liveDoc: BrandConfigDoc | null;
  liveError: string | null;
  draftDoc: BrandConfigDoc | null;
  draftError: string | null;
}) {
  return (
    <VStack gap={4}>
      <VStack gap={2}>
        <HStack gap={2}>
          <Heading level={3}>
            {isServerBrand
              ? 'Cấu hình đang áp dụng (live)'
              : 'Cấu hình brand đang dùng'}
          </Heading>
          <Badge label="Chỉ xem" variant="neutral" />
        </HStack>
        {isServerBrand ? (
          liveDoc ? (
            <VoiceDocView doc={liveDoc} />
          ) : (
            <Text color="secondary" display="block">
              {liveError ?? 'Không đọc được cấu hình live.'}
            </Text>
          )
        ) : (
          <>
            <Text color="secondary" display="block">
              Brand này không có file cấu hình riêng ở server — cổng
              kiểm tra dùng chính bản nháp brand đã lưu dưới đây làm
              cấu hình của brand.
            </Text>
            {draftDoc ? (
              <VoiceDocView doc={draftDoc} />
            ) : (
              <Text color="secondary" display="block">
                {draftError ?? 'Chưa có bản nháp brand.'}
              </Text>
            )}
          </>
        )}
      </VStack>

      <VStack gap={2}>
        <Heading level={3}>Sửa bản nháp brand</Heading>
        {draftDoc ? (
          <DraftEditor brandId={brandId} doc={draftDoc} />
        ) : (
          <EmptyState
            title="Chưa có bản nháp brand"
            description={
              draftError ??
              'Bản nháp brand được dựng khi tạo brand mới hoặc dựng từ website của brand.'
            }
          />
        )}
      </VStack>
    </VStack>
  );
}
