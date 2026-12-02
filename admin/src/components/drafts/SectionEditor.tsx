'use client';

import {useMemo, useState} from 'react';
import {useRouter} from 'next/navigation';
import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import type {
  AssembledContext,
  BriefInput,
  DraftOutlineItem,
  DraftSection,
} from '@/lib/core/tools';
import {errorOf, postJson} from '@/lib/ui';

interface SectionDraft {
  sectionId: string;
  heading: string;
  intent: string;
  targetWords: string;
  text: string;
  origIntent: string;
  origTarget: number;
  isNew?: boolean;
  outlineHeading?: string;
}

function toDraft(s: DraftSection, i: number): SectionDraft {
  return {
    sectionId: s.id ?? s.section_id ?? `s${i + 1}`,
    heading: s.heading ?? '',
    intent: s.intent ?? '',
    targetWords: s.target_words ? String(s.target_words) : '',
    text: s.text ?? '',
    origIntent: s.intent ?? '',
    origTarget: s.target_words ?? 0,
  };
}

/**
 * Per-section editor for one draft (round 10): heading / intent /
 * target words / text, saved ONE section at a time through
 * save_section — the same section-by-section discipline the
 * writing flow uses (never one long overwrite). Untouched
 * intent/target keep their stored values (the core's R8 rule);
 * the flags below are how the editor says "untouched".
 */
function SectionRow({
  draftId,
  section,
  onSaved,
}: {
  draftId: string;
  section: SectionDraft;
  onSaved: () => void;
}) {
  const [heading, setHeading] = useState(section.heading);
  const [intent, setIntent] = useState(section.intent);
  const [targetWords, setTargetWords] = useState(section.targetWords);
  const [text, setText] = useState(section.text);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const words = text.trim() ? text.trim().split(/\s+/).length : 0;

  const save = async () => {
    setBusy(true);
    setError(null);
    setSaved(false);
    try {
      const targetNum = Number(targetWords);
      const res = await postJson('/api/drafts/section', {
        draftId,
        sectionId: section.sectionId,
        heading,
        text,
        intent,
        intentEdited: intent !== section.origIntent,
        targetWords:
          Number.isFinite(targetNum) && targetNum > 0 ? targetNum : 0,
        targetEdited:
          (Number.isFinite(targetNum) ? targetNum : 0) !==
          section.origTarget,
      });
      const err = errorOf(res);
      if (err) return setError(err);
      setSaved(true);
      onSaved();
    } finally {
      setBusy(false);
    }
  };

  return (
    <VStack gap={2}>
      <HStack gap={2} vAlign="center" wrap="wrap">
        <Badge label={section.sectionId} variant="info" />
        <Text type="supporting" color="secondary">
          {words} từ
          {section.origTarget > 0 && ` / mục tiêu ${section.origTarget}`}
        </Text>
        {saved && <Badge label="Đã lưu" variant="success" />}
      </HStack>
      <TextInput
        label="Tiêu đề mục"
        value={heading}
        onChange={v => setHeading(v)}
      />
      {section.outlineHeading && heading !== section.outlineHeading && (
        <Button
          label="Dùng tiêu đề đã duyệt"
          size="sm"
          variant="ghost"
          onClick={() => setHeading(section.outlineHeading ?? heading)}
        />
      )}
      <HStack gap={2} wrap="wrap">
        <TextInput
          label="Ý định (intent)"
          value={intent}
          onChange={v => setIntent(v)}
        />
        <TextInput
          label="Số từ mục tiêu"
          value={targetWords}
          onChange={v => setTargetWords(v.replace(/[^0-9]/g, ''))}
        />
      </HStack>
      <TextArea
        label="Nội dung mục"
        value={text}
        rows={8}
        onChange={v => setText(v)}
      />
      {error && <Banner status="error" title="Lỗi" description={error} />}
      <HStack gap={2}>
        <Button
          label={busy ? 'Đang lưu…' : `Lưu mục ${section.sectionId}`}
          variant="secondary"
          size="sm"
          isLoading={busy}
          isDisabled={busy || !heading.trim()}
          clickAction={save}
        />
      </HStack>
    </VStack>
  );
}

/** Split the assembled context_text back into its parts for
 * display: the core renders "[N. PART_NAME]\n<content>" blocks
 * joined by blank lines, in ordered_context order. */
function splitContextParts(
  ctx: AssembledContext,
): Array<{part: string; chars: number; text: string}> {
  const blocks = ctx.context_text.split(/\n(?=\[\d+\. [A-Z_]+\]\n)/);
  return ctx.ordered_context.map((o, i) => {
    const block = blocks[i] ?? '';
    const nl = block.indexOf('\n');
    return {
      part: o.part,
      chars: o.chars,
      text: nl >= 0 ? block.slice(nl + 1) : block,
    };
  });
}

function ContextViewer({brief}: {brief: BriefInput}) {
  const [ctx, setCtx] = useState<AssembledContext | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [openPart, setOpenPart] = useState<string | null>(null);

  const load = async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await postJson('/api/drafts/context', {brief});
      const err = errorOf(res);
      if (err) return setError(err);
      setCtx(res as unknown as AssembledContext);
    } finally {
      setBusy(false);
    }
  };

  const parts = useMemo(() => (ctx ? splitContextParts(ctx) : []), [ctx]);

  return (
    <VStack gap={2}>
      <HStack gap={2} vAlign="center">
        <Button
          label={busy ? 'Đang dựng…' : 'Xem ngữ cảnh viết'}
          variant="secondary"
          size="sm"
          isLoading={busy}
          clickAction={load}
        />
        <Text type="supporting" color="secondary">
          Đúng thứ tự các phần model viết bài nhận được — chỉ xem,
          không lưu gì.
        </Text>
      </HStack>
      {error && <Banner status="error" title="Lỗi" description={error} />}
      {ctx && (
        <VStack gap={2}>
          <HStack gap={2} wrap="wrap">
            <Badge
              label={`${ctx.counts.sources} dữ kiện kích hoạt`}
              variant="info"
            />
            <Badge
              label={`${ctx.counts.craft_cards} thẻ kỹ thuật`}
              variant="info"
            />
            <Badge
              label={`${ctx.counts.exemplars} bài mẫu`}
              variant="info"
            />
            {ctx.depth_material ? (
              <Badge
                label={`Có tư liệu chiều sâu (${ctx.depth_material.fact_items} mục từ gói nghiên cứu)`}
                variant="success"
              />
            ) : (
              <Badge label="Không có tư liệu chiều sâu" variant="neutral" />
            )}
            {ctx.style_profile && (
              <Badge
                label={`Văn phong: ${ctx.style_profile.name}`}
                variant="info"
              />
            )}
          </HStack>
          {ctx.truncated_parts.length > 0 && (
            <Banner
              status="warning"
              title={`Một số phần bị cắt vì ngân sách ngữ cảnh: ${ctx.truncated_parts.join(', ')}`}
            />
          )}
          {ctx.style_profile_error && (
            <Banner
              status="warning"
              title="Profile văn phong không gắn được"
              description={ctx.style_profile_error}
            />
          )}
          {ctx.depth_material_error && (
            <Banner
              status="warning"
              title="Tư liệu chiều sâu không đọc được"
              description={ctx.depth_material_error}
            />
          )}
          {parts.map(p => (
            <VStack key={p.part} gap={1}>
              <HStack gap={2} vAlign="center">
                <Text weight="semibold">{p.part}</Text>
                <Text type="supporting" color="secondary">
                  {p.chars.toLocaleString('vi-VN')} ký tự
                </Text>
                <Button
                  label={openPart === p.part ? 'Thu gọn' : 'Xem'}
                  variant="ghost"
                  size="sm"
                  onClick={() =>
                    setOpenPart(openPart === p.part ? null : p.part)
                  }
                />
              </HStack>
              {openPart === p.part && (
                <Text
                  type="supporting"
                  display="block"
                  style={{whiteSpace: 'pre-wrap'}}>
                  {p.text}
                </Text>
              )}
            </VStack>
          ))}
        </VStack>
      )}
    </VStack>
  );
}

export function SectionEditor({
  draftId,
  brief,
  sections,
  outline,
  hasSeoProfile,
  hasApprovedOutline,
}: {
  draftId: string;
  brief: BriefInput;
  sections: DraftSection[];
  outline: DraftOutlineItem[];
  hasSeoProfile: boolean;
  hasApprovedOutline: boolean;
}) {
  const router = useRouter();
  const [extra, setExtra] = useState<SectionDraft[]>([]);
  const [outlineBusy, setOutlineBusy] = useState(false);
  const [outlineError, setOutlineError] = useState<string | null>(null);
  const [outlineNote, setOutlineNote] = useState<string | null>(null);

  const saved = sections.map(toDraft);
  const outlineIds = new Set(outline.map(item => item.id));
  const savedById = new Map(saved.map(section => [section.sectionId, section]));
  const existing = hasApprovedOutline ? [
    ...outline.map((item, i) => ({
      ...(savedById.get(item.id) ?? toDraft(item, i)),
      outlineHeading: item.heading,
    })),
    ...saved.filter(section => !outlineIds.has(section.sectionId)),
  ] : saved;
  // A locally-added row whose id has since arrived via props (its
  // first save + refresh) is dropped — the stored row replaces it.
  const existingIds = new Set(existing.map(s => s.sectionId));
  const all = [
    ...existing,
    ...extra.filter(s => !existingIds.has(s.sectionId)),
  ];

  const addSection = () => {
    const used = new Set(all.map(s => s.sectionId));
    let n = all.length + 1;
    while (used.has(`s${n}`)) n += 1;
    setExtra(list => [
      ...list,
      {
        sectionId: `s${n}`,
        heading: '',
        intent: '',
        targetWords: '',
        text: '',
        origIntent: '',
        origTarget: 0,
        isNew: true,
      },
    ]);
  };

  const genOutline = async () => {
    setOutlineBusy(true);
    setOutlineError(null);
    setOutlineNote(null);
    try {
      const res = await postJson('/api/drafts/outline', {draftId, brief});
      const err = errorOf(res);
      if (err) return setOutlineError(err);
      const r = res as unknown as {
        ok: boolean;
        source: string;
        outline: DraftOutlineItem[];
        error?: string;
      };
      if (!r.ok) return setOutlineError(r.error ?? 'Không tạo được outline.');
      setOutlineNote(
        `Đã lưu outline ${r.outline.length} mục vào bản nháp (nguồn: ${r.source}).`,
      );
      router.refresh();
    } finally {
      setOutlineBusy(false);
    }
  };

  return (
    <VStack gap={4}>
      <VStack gap={2}>
        <HStack gap={2} vAlign="center" wrap="wrap">
          <Text weight="semibold">Outline</Text>
          {!hasSeoProfile && <Button
            label={
              outlineBusy
                ? 'Đang tạo…'
                : outline.length > 0
                  ? 'Tạo lại outline mẫu'
                  : 'Tạo outline mẫu'
            }
            variant="secondary"
            size="sm"
            isLoading={outlineBusy}
            clickAction={genOutline}
          />}
        </HStack>
        {outlineError && (
          <Banner status="error" title="Lỗi" description={outlineError} />
        )}
        {outlineNote && <Banner status="success" title={outlineNote} />}
        {outline.length === 0 ? (
          <Text type="supporting" color="secondary" display="block">
            {hasSeoProfile
              ? 'Mở phần SEO để đề xuất và duyệt dàn ý trước khi viết.'
              : 'Tạo dàn ý mẫu theo định dạng bài hoặc viết từng mục bên dưới.'}
          </Text>
        ) : (
          <VStack gap={1}>
            {outline.map(item => (
              <Text key={item.id} type="supporting" display="block">
                <Badge label={item.id} variant="neutral" /> {item.heading}
                {item.intent && ` — ${item.intent}`}
                {item.target_words ? ` · ~${item.target_words} từ` : ''}
              </Text>
            ))}
          </VStack>
        )}
        <ContextViewer brief={brief} />
      </VStack>

      <VStack gap={4}>
        {all.map(s => (
          <SectionRow
            key={s.sectionId}
            draftId={draftId}
            section={s}
            onSaved={() => router.refresh()}
          />
        ))}
        <HStack gap={2}>
          <Button
            label="Thêm mục mới"
            variant="secondary"
            size="sm"
            clickAction={addSection}
          />
        </HStack>
      </VStack>
    </VStack>
  );
}
