'use client';

import {useState} from 'react';
import {useRouter} from 'next/navigation';
import {Badge} from '@astryxdesign/core/Badge';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Link} from '@astryxdesign/core/Link';
import {Selector} from '@astryxdesign/core/Selector';
import {Text} from '@astryxdesign/core/Text';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import type {PackItem} from '@/lib/core/tools';
import {
  FACT_FIELD_LABELS,
  ITEM_STATUS_LABELS,
  ITEM_STATUS_VARIANTS,
  claimExcerpt,
  displayValue,
  formatDateTime,
  truncateText,
} from '@/lib/labels';
import {errorOf, postJson} from '@/lib/ui';

/** Fact fields the core accepts on a fact item (propose_pack_item). */
const FACT_FIELDS = [
  'price_vnd_per_250g',
  'price_display',
  'pack_weight_g',
  'pack_weight_option_g',
  'origin',
  'known_price_vnd',
  'delivery_days',
  'roast_weekday',
  'entry',
  'claim',
] as const;

export interface CorpusOption {
  id: string;
  version: number;
  title: string;
}

/** One-line summary of an item's payload, by kind. The full payload
 * is one toggle away (and is what the edit mode edits). */
export function PayloadSummary({item}: {item: PackItem}) {
  const p = item.payload;
  if (item.kind === 'fact') {
    const field = typeof p.field === 'string' ? p.field : '';
    const fieldLabel = FACT_FIELD_LABELS[field] ?? field;
    // Claim items store a scraped page text as their value — show
    // the claim (field + flagged phrase + a short excerpt around
    // it), never the raw page text (review H2). When the stored
    // excerpt doesn't contain the claim sentence at all, say that
    // instead of printing page chrome.
    if (field === 'claim') {
      const excerpt = claimExcerpt(p.value, p.phrase);
      return (
        <Text display="block">
          <Text weight="semibold">{fieldLabel}: </Text>
          {typeof p.phrase === 'string' && p.phrase ? (
            <>“{p.phrase}”</>
          ) : null}
          {excerpt ? (
            <> — {excerpt}</>
          ) : (
            <Text color="secondary">
              {' '}
              — trích đoạn nguồn lưu trong gói không chứa nguyên câu
              claim; bấm “Xem payload” để đối chiếu.
            </Text>
          )}
        </Text>
      );
    }
    return (
      <Text display="block">
        <Text weight="semibold">{fieldLabel}: </Text>
        {truncateText(displayValue(p.value), 140)}
        {typeof p.phrase === 'string' && p.phrase ? (
          <Text color="secondary"> — “{p.phrase}”</Text>
        ) : null}
      </Text>
    );
  }
  if (item.kind === 'brand_rule') {
    const brand = (p.brand ?? {}) as {name?: string};
    const examples = Array.isArray(p.examples) ? p.examples.length : 0;
    const notes = Array.isArray(p.review_notes) ? p.review_notes.length : 0;
    return (
      <Text display="block">
        Bản nháp luật giọng cho <Text weight="semibold">{brand.name ?? 'brand'}</Text>
        {' — '}
        {examples} ví dụ, {notes} ghi chú cần người duyệt quyết (từ cấm bắt
        đầu trống, claim cần bằng chứng).
      </Text>
    );
  }
  if (item.kind === 'style_candidate') {
    const samples = Array.isArray(p.samples) ? p.samples.length : 0;
    return (
      <Text display="block">
        Profile “{String(p.name ?? '')}” từ {samples} bài mẫu — chỉ lưu
        thống kê và đặc tính, không lưu đoạn văn gốc.
      </Text>
    );
  }
  if (item.kind === 'persona_frame') {
    const data = (p.data ?? {}) as {name?: string; role?: string};
    return (
      <Text display="block">
        Khung thẻ persona <Text weight="semibold">{data.name ?? ''}</Text>
        {data.role ? <> — {data.role}</> : null}. Phần thế đứng và tính
        cách để trống cho chủ brand điền khi duyệt.
      </Text>
    );
  }
  if (item.kind === 'corpus_choice') {
    return (
      <Text display="block">
        Gắn corpus <Text weight="semibold">{String(p.corpus_id ?? '')}</Text>
        {' '}phiên bản {String(p.version ?? '')} cho brand này.
      </Text>
    );
  }
  return <Text display="block">{truncateText(displayValue(p), 140)}</Text>;
}

export function PackItemCard({
  brandId,
  item,
  lockedBy,
  corpora,
}: {
  brandId: string;
  item: PackItem;
  lockedBy: string | null;
  corpora: CorpusOption[];
}) {
  const router = useRouter();
  const [showJson, setShowJson] = useState(false);
  const [showProvenance, setShowProvenance] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editText, setEditText] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [pending, setPending] = useState<
    'approve' | 'reject' | 'edit' | null
  >(null);
  // Simple-form edit state (fact / corpus_choice — review M6;
  // persona_frame / style_candidate added in the Codex-review
  // round: every kind whose payload the core validates by named
  // fields gets a structured form; brand_rule's payload is a whole
  // brand draft document, so it keeps the JSON editor, labelled
  // advanced — its structured surface is the config-page editor
  // for the saved draft).
  const [factField, setFactField] = useState('');
  const [factValue, setFactValue] = useState('');
  const [factPhrase, setFactPhrase] = useState('');
  const [choiceCorpusId, setChoiceCorpusId] = useState('');
  const [personaName, setPersonaName] = useState('');
  const [personaAge, setPersonaAge] = useState('');
  const [personaOrigin, setPersonaOrigin] = useState('');
  const [personaRole, setPersonaRole] = useState('');
  const [personaStance, setPersonaStance] = useState('');
  const [personaSelf, setPersonaSelf] = useState('');
  const [personaReader, setPersonaReader] = useState('');
  const [personaTraits, setPersonaTraits] = useState('');
  const [styleName, setStyleName] = useState('');
  const [styleSamples, setStyleSamples] = useState<string[]>([]);

  const decide = async (
    decision: 'approve' | 'reject' | 'edit',
    editedPayload?: Record<string, unknown>,
  ) => {
    setActionError(null);
    setPending(decision);
    try {
      const result = await postJson('/api/pack/decide', {
        brandId,
        itemId: item.id,
        decision,
        editedPayload,
      });
      const err = errorOf(result);
      if (err) {
        setActionError(err);
        return;
      }
      setEditing(false);
      router.refresh();
    } finally {
      setPending(null);
    }
  };

  const startEdit = () => {
    setEditError(null);
    const p = item.payload;
    if (item.kind === 'fact') {
      setFactField(typeof p.field === 'string' ? p.field : '');
      setFactValue(
        typeof p.value === 'string'
          ? p.value
          : p.value === null || p.value === undefined
            ? ''
            : String(p.value),
      );
      setFactPhrase(typeof p.phrase === 'string' ? p.phrase : '');
    } else if (item.kind === 'corpus_choice') {
      setChoiceCorpusId(typeof p.corpus_id === 'string' ? p.corpus_id : '');
    } else if (item.kind === 'persona_frame') {
      const data = (p.data ?? {}) as Record<string, unknown>;
      const address = (data.address ?? {}) as Record<string, unknown>;
      setPersonaName(typeof data.name === 'string' ? data.name : '');
      setPersonaAge(
        data.age === null || data.age === undefined ? '' : String(data.age),
      );
      setPersonaOrigin(typeof data.origin === 'string' ? data.origin : '');
      setPersonaRole(typeof data.role === 'string' ? data.role : '');
      setPersonaStance(typeof data.stance === 'string' ? data.stance : '');
      setPersonaSelf(typeof address.self === 'string' ? address.self : '');
      setPersonaReader(
        typeof address.reader === 'string' ? address.reader : '',
      );
      setPersonaTraits(
        Array.isArray(data.personality_traits)
          ? data.personality_traits.map(String).join('\n')
          : '',
      );
    } else if (item.kind === 'style_candidate') {
      setStyleName(typeof p.name === 'string' ? p.name : '');
      setStyleSamples(
        Array.isArray(p.samples) ? p.samples.map(String) : [],
      );
    } else {
      setEditText(JSON.stringify(p, null, 2));
    }
    setEditing(true);
  };

  const submitEdit = async () => {
    if (item.kind === 'fact') {
      const original = item.payload.value;
      const numeric =
        typeof original === 'number' && factValue.trim() !== '' &&
        !Number.isNaN(Number(factValue));
      const payload: Record<string, unknown> = {
        field: factField,
        value: numeric ? Number(factValue) : factValue,
      };
      if (factPhrase.trim() !== '') payload.phrase = factPhrase.trim();
      setEditError(null);
      await decide('edit', payload);
      return;
    }
    if (item.kind === 'corpus_choice') {
      const chosen = corpora.find(c => c.id === choiceCorpusId);
      if (!chosen) {
        setEditError('Hãy chọn một corpus trong danh sách.');
        return;
      }
      setEditError(null);
      await decide('edit', {
        corpus_id: chosen.id,
        version: chosen.version,
      });
      return;
    }
    if (item.kind === 'persona_frame') {
      if (!personaName.trim()) {
        setEditError('Persona cần có tên (core yêu cầu data.name).');
        return;
      }
      // Merge the form back into a copy of the stored payload —
      // fields the form does not show (address extras, _note, any
      // Card V2 fields) ride along untouched.
      const payload = JSON.parse(
        JSON.stringify(item.payload),
      ) as Record<string, unknown>;
      const data = {
        ...((payload.data ?? {}) as Record<string, unknown>),
      };
      data.name = personaName.trim();
      const ageN = Number(personaAge);
      data.age =
        personaAge.trim() !== '' && Number.isFinite(ageN)
          ? ageN
          : personaAge.trim();
      data.origin = personaOrigin;
      data.role = personaRole;
      data.stance = personaStance;
      data.address = {
        ...((data.address ?? {}) as Record<string, unknown>),
        self: personaSelf,
        reader: personaReader,
      };
      data.personality_traits = personaTraits
        .split('\n')
        .map(s => s.trim())
        .filter(Boolean);
      payload.data = data;
      setEditError(null);
      await decide('edit', payload);
      return;
    }
    if (item.kind === 'style_candidate') {
      const samples = styleSamples.map(s => s.trim()).filter(Boolean);
      if (samples.length === 0) {
        setEditError(
          'Cần ít nhất một bài mẫu — core từ chối style item không có mẫu khi áp dụng.',
        );
        return;
      }
      const payload = JSON.parse(
        JSON.stringify(item.payload),
      ) as Record<string, unknown>;
      payload.name = styleName.trim();
      payload.samples = samples;
      setEditError(null);
      await decide('edit', payload);
      return;
    }
    let parsed: unknown;
    try {
      parsed = JSON.parse(editText);
    } catch {
      setEditError('JSON chưa hợp lệ — sửa lại cú pháp trước khi lưu.');
      return;
    }
    if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
      setEditError('Payload phải là một đối tượng JSON.');
      return;
    }
    setEditError(null);
    await decide('edit', parsed as Record<string, unknown>);
  };

  const isProposed = item.status === 'proposed';
  const busy = pending !== null;

  return (
    <Card padding={3}>
      <VStack gap={2}>
        <HStack gap={2} vAlign="center">
          <Badge
            label={ITEM_STATUS_LABELS[item.status] ?? item.status}
            variant={ITEM_STATUS_VARIANTS[item.status] ?? 'neutral'}
          />
          {item.reference && <Badge label="Tài liệu tham khảo" variant="neutral" />}
        </HStack>

        <PayloadSummary item={item} />

        {/* Provenance stays one tap away, never in the way of the
            decision itself (Smith's visual-first direction). */}
        <HStack gap={2} vAlign="center">
          <Button
            label={showProvenance ? 'Ẩn nguồn gốc' : 'Nguồn gốc'}
            variant="ghost"
            size="sm"
            onClick={() => setShowProvenance(v => !v)}
          />
          {item.decided_at && (
            <Text type="supporting" color="secondary">
              Đã quyết lúc {formatDateTime(item.decided_at)}
              {item.applied_at
                ? ` · đã áp dụng lúc ${formatDateTime(item.applied_at)}`
                : ''}
            </Text>
          )}
        </HStack>
        {showProvenance && (
          <Text type="supporting" color="secondary" display="block">
            Nguồn: {item.provenance.source_url ? (
              <Link href={item.provenance.source_url}>
                {item.provenance.source_url}
              </Link>
            ) : (
              'không có URL nguồn'
            )}
            {item.provenance.note ? <> — {item.provenance.note}</> : null}
          </Text>
        )}

        {item.original_payload && (
          <Text type="supporting" color="secondary" display="block">
            Mục này đã được sửa khi duyệt — payload gốc vẫn được giữ trong
            gói để đối chiếu.
          </Text>
        )}

        {actionError && (
          <Text type="supporting" color="secondary" display="block">
            Lỗi: {actionError}
          </Text>
        )}

        {showJson && !editing && (
          <TextArea
            label="Payload (JSON)"
            isLabelHidden
            value={JSON.stringify(item.payload, null, 2)}
            rows={10}
            isReadOnly
            onChange={() => undefined}
          />
        )}

        {editing ? (
          <VStack gap={2}>
            {item.kind === 'fact' ? (
              <>
                <Selector
                  label="Trường sự kiện"
                  size="sm"
                  value={factField}
                  options={FACT_FIELDS.map(f => ({
                    value: f,
                    label: FACT_FIELD_LABELS[f] ?? f,
                  }))}
                  onChange={v => v && setFactField(v)}
                />
                {factField === 'claim' ? (
                  <TextArea
                    label="Giá trị (đoạn văn chứa claim)"
                    value={factValue}
                    rows={6}
                    onChange={v => setFactValue(v)}
                  />
                ) : (
                  <TextInput
                    label="Giá trị"
                    value={factValue}
                    onChange={v => setFactValue(v)}
                  />
                )}
                {factField === 'claim' && (
                  <TextInput
                    label="Cụm claim cần bằng chứng"
                    value={factPhrase}
                    onChange={v => setFactPhrase(v)}
                  />
                )}
              </>
            ) : item.kind === 'corpus_choice' ? (
              <Selector
                label="Corpus gắn cho brand"
                size="sm"
                value={choiceCorpusId}
                options={corpora.map(c => ({
                  value: c.id,
                  label: `${c.title || c.id} · bản ${c.version}`,
                }))}
                onChange={v => v && setChoiceCorpusId(v)}
              />
            ) : item.kind === 'persona_frame' ? (
              <>
                <HStack gap={2}>
                  <TextInput
                    label="Tên persona"
                    value={personaName}
                    onChange={v => setPersonaName(v)}
                  />
                  <TextInput
                    label="Tuổi"
                    value={personaAge}
                    onChange={v => setPersonaAge(v)}
                  />
                </HStack>
                <TextInput
                  label="Quê quán / gốc gác"
                  value={personaOrigin}
                  onChange={v => setPersonaOrigin(v)}
                />
                <TextArea
                  label="Vai trò"
                  value={personaRole}
                  rows={2}
                  onChange={v => setPersonaRole(v)}
                />
                <TextArea
                  label="Thế đứng (stance)"
                  value={personaStance}
                  rows={2}
                  onChange={v => setPersonaStance(v)}
                />
                <HStack gap={2}>
                  <TextInput
                    label="Tự xưng"
                    value={personaSelf}
                    onChange={v => setPersonaSelf(v)}
                  />
                  <TextInput
                    label="Gọi người đọc"
                    value={personaReader}
                    onChange={v => setPersonaReader(v)}
                  />
                </HStack>
                <TextArea
                  label="Tính cách (mỗi dòng một nét)"
                  value={personaTraits}
                  rows={3}
                  onChange={v => setPersonaTraits(v)}
                />
              </>
            ) : item.kind === 'style_candidate' ? (
              <>
                <TextInput
                  label="Tên profile văn phong"
                  value={styleName}
                  onChange={v => setStyleName(v)}
                />
                {styleSamples.map((sample, i) => (
                  <VStack key={i} gap={1}>
                    <TextArea
                      label={`Bài mẫu ${i + 1}`}
                      value={sample}
                      rows={6}
                      onChange={v =>
                        setStyleSamples(prev =>
                          prev.map((s, j) => (j === i ? v : s)),
                        )
                      }
                    />
                    <Button
                      label={`Bỏ bài mẫu ${i + 1}`}
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setStyleSamples(prev =>
                          prev.filter((_, j) => j !== i),
                        )
                      }
                    />
                  </VStack>
                ))}
                <Button
                  label="Thêm bài mẫu"
                  variant="secondary"
                  size="sm"
                  onClick={() => setStyleSamples(prev => [...prev, ''])}
                />
                <Text type="supporting" color="secondary" display="block">
                  Chỉ thống kê và đặc tính văn phong được lưu thành
                  profile — đoạn văn gốc không được lưu (store_excerpts
                  luôn tắt với mục từ gói nghiên cứu).
                </Text>
              </>
            ) : (
              <>
                <TextArea
                  label="Payload đã sửa (JSON — nâng cao)"
                  value={editText}
                  rows={12}
                  onChange={v => setEditText(v)}
                />
                <Text type="supporting" color="secondary" display="block">
                  Mục này là một tài liệu cấu hình nguyên khối (bản
                  nháp brand) nên sửa bằng JSON. Sau khi áp dụng, bản
                  nháp đã lưu có trình sửa có cấu trúc ở trang Cấu
                  hình brand.
                </Text>
              </>
            )}
            {editError && (
              <Text type="supporting" color="secondary" display="block">
                Lỗi: {editError}
              </Text>
            )}
            <HStack gap={2}>
              <Button
                label={pending === 'edit' ? 'Đang lưu…' : 'Lưu bản sửa & duyệt'}
                variant="primary"
                size="sm"
                isLoading={pending === 'edit'}
                isDisabled={busy && pending !== 'edit'}
                clickAction={submitEdit}
              />
              <Button
                label="Hủy sửa"
                variant="ghost"
                size="sm"
                isDisabled={busy}
                onClick={() => setEditing(false)}
              />
            </HStack>
          </VStack>
        ) : (
          <HStack gap={2}>
            <Button
              label={showJson ? 'Ẩn payload' : 'Xem payload'}
              variant="ghost"
              size="sm"
              onClick={() => setShowJson(v => !v)}
            />
            {isProposed &&
              (lockedBy ? (
                <Text type="supporting" color="secondary">
                  Đang bị khóa bởi mâu thuẫn ở phía trên — xử lý mâu thuẫn
                  trước.
                </Text>
              ) : (
                <>
                  <Button
                    label={pending === 'approve' ? 'Đang duyệt…' : 'Duyệt'}
                    variant="primary"
                    size="sm"
                    isLoading={pending === 'approve'}
                    isDisabled={busy && pending !== 'approve'}
                    clickAction={() => decide('approve')}
                  />
                  <Button
                    label="Sửa rồi duyệt"
                    variant="secondary"
                    size="sm"
                    isDisabled={busy}
                    onClick={startEdit}
                  />
                  <Button
                    label={pending === 'reject' ? 'Đang bỏ…' : 'Bỏ'}
                    variant="destructive"
                    size="sm"
                    isLoading={pending === 'reject'}
                    isDisabled={busy && pending !== 'reject'}
                    clickAction={() => decide('reject')}
                  />
                </>
              ))}
          </HStack>
        )}
      </VStack>
    </Card>
  );
}
