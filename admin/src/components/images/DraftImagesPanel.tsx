'use client';

import {useState} from 'react';
import {useRouter} from 'next/navigation';
import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Selector} from '@astryxdesign/core/Selector';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Thumbnail} from '@astryxdesign/core/Thumbnail';
import type {
  DraftImageEntry,
  FulfilResult,
  ImageCheckResult,
  ImageManifest,
  ImagePlanItem,
} from '@/lib/core/tools';
import {errorOf, postJson} from '@/lib/ui';

const ROLE_LABELS: Record<string, string> = {
  featured: 'Ảnh bìa',
  in_content: 'Ảnh trong bài',
};

const SOURCE_LABELS: Record<string, string> = {
  client: 'Ảnh khách',
  ai: 'Ảnh AI',
};

function slotTitle(item: ImagePlanItem): string {
  const role = ROLE_LABELS[item.role] ?? item.role;
  return item.section_heading ? `${role} — ${item.section_heading}` : role;
}

const GRADE_OPTIONS = [
  {value: '0', label: '0 — sai nội dung / lệch phong cách'},
  {value: '1', label: '1 — dùng được, còn dè dặt'},
  {value: '2', label: '2 — khớp'},
];

/**
 * Per-slot actions (round 10): assign/replace the slot's image
 * by ref/URL (set_image — 'ai' or 'client' sources; 'searched'
 * fulfilment needs a vetted candidate from the image-chain v2
 * pool and is not offered here), and record vision grades.
 * The grades are produced by the AI in the MAIN app, which can
 * actually see the image — this form only pastes them in; the
 * admin never grades an image it cannot see.
 */
function SlotActions({
  draftId,
  item,
  entry,
}: {
  draftId: string;
  item: ImagePlanItem;
  entry: DraftImageEntry | undefined;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [source, setSource] = useState<'ai' | 'client'>(
    entry?.source === 'client' ? 'client' : 'ai',
  );
  const [ref, setRef] = useState(entry?.ref ?? '');
  const [alt, setAlt] = useState(entry?.alt ?? '');
  const [caption, setCaption] = useState(entry?.caption ?? '');
  const [description, setDescription] = useState(entry?.description ?? '');
  const [filename, setFilename] = useState(entry?.filename ?? '');
  const [promptUsed, setPromptUsed] = useState(entry?.prompt_used ?? '');
  const [contentGrade, setContentGrade] = useState(
    String(entry?.vision_check?.content_grade ?? 2),
  );
  const [styleGrade, setStyleGrade] = useState(
    String(entry?.vision_check?.style_grade ?? 2),
  );
  const [visionNotes, setVisionNotes] = useState(
    entry?.vision_check?.notes ?? '',
  );
  const [busy, setBusy] = useState<'set' | 'vision' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);

  const hasImage = (entry?.ref ?? '').trim() !== '';

  const saveImage = async () => {
    setBusy('set');
    setError(null);
    setNote(null);
    try {
      const res = await postJson('/api/images/set', {
        draftId,
        imageId: item.id,
        source,
        ref: ref.trim(),
        alt,
        caption,
        description,
        filename,
        promptUsed: source === 'ai' ? promptUsed : '',
      });
      const err = errorOf(res);
      if (err) return setError(err);
      const r = res as unknown as {notes: Array<{detail: string}>};
      setNote(
        r.notes.length > 0
          ? `Đã gán ảnh. Lưu ý từ bộ kiểm tra: ${r.notes.map(n => n.detail).join('; ')}`
          : 'Đã gán ảnh — không có lưu ý nào từ bộ kiểm tra.',
      );
      router.refresh();
    } finally {
      setBusy(null);
    }
  };

  const saveVision = async () => {
    setBusy('vision');
    setError(null);
    setNote(null);
    try {
      const res = await postJson('/api/images/vision', {
        draftId,
        imageId: item.id,
        contentGrade: Number(contentGrade),
        styleGrade: Number(styleGrade),
        notes: visionNotes,
      });
      const err = errorOf(res);
      if (err) return setError(err);
      setNote('Đã ghi điểm vision cho ô này.');
      router.refresh();
    } finally {
      setBusy(null);
    }
  };

  if (!open) {
    return (
      <HStack gap={2}>
        <Button
          label={hasImage ? 'Thay ảnh / chấm vision' : 'Gán ảnh cho ô này'}
          variant="ghost"
          size="sm"
          onClick={() => setOpen(true)}
        />
      </HStack>
    );
  }

  return (
    <VStack gap={2}>
      <Selector
        label="Nguồn ảnh"
        value={source}
        options={[
          {value: 'ai', label: 'Ảnh AI tạo cho bài này'},
          {value: 'client', label: 'Ảnh thật của khách'},
        ]}
        onChange={v => setSource(v as 'ai' | 'client')}
      />
      <TextInput
        label="Đường dẫn / URL ảnh (ref)"
        placeholder="ví dụ: images/kho-ca-loc.jpg hoặc https://…"
        value={ref}
        onChange={v => setRef(v)}
      />
      <TextInput
        label="Alt text (để trống = gợi ý của core, sẽ bị đánh dấu)"
        value={alt}
        onChange={v => setAlt(v)}
      />
      <HStack gap={2} wrap="wrap">
        <TextInput
          label="Caption"
          value={caption}
          onChange={v => setCaption(v)}
        />
        <TextInput
          label="Tên file (tùy chọn)"
          value={filename}
          onChange={v => setFilename(v)}
        />
      </HStack>
      <TextInput
        label="Mô tả ảnh"
        value={description}
        onChange={v => setDescription(v)}
      />
      {source === 'ai' && (
        <TextInput
          label="Prompt đã dùng (phải chứa khối phong cách của brand)"
          value={promptUsed}
          onChange={v => setPromptUsed(v)}
        />
      )}
      {error && <Banner status="error" title="Lỗi" description={error} />}
      {note && <Banner status="success" title={note} />}
      <HStack gap={2}>
        <Button
          label={busy === 'set' ? 'Đang gán…' : 'Gán ảnh'}
          variant="primary"
          size="sm"
          isLoading={busy === 'set'}
          isDisabled={busy !== null || !ref.trim()}
          clickAction={saveImage}
        />
      </HStack>
      {hasImage && (
        <VStack gap={2}>
          <Text weight="semibold" display="block">
            Chấm vision cho ảnh hiện tại
          </Text>
          <Text type="supporting" color="secondary" display="block">
            Điểm do AI ở ứng dụng chính chấm khi NHÌN ảnh thật —
            dán kết quả vào đây; trang quản trị không tự chấm ảnh
            nó không thấy. Thay ảnh mới sẽ xóa điểm của ảnh cũ.
          </Text>
          <HStack gap={2} wrap="wrap">
            <Selector
              label="Điểm nội dung"
              value={contentGrade}
              options={GRADE_OPTIONS}
              onChange={v => setContentGrade(v)}
            />
            <Selector
              label="Điểm phong cách"
              value={styleGrade}
              options={GRADE_OPTIONS}
              onChange={v => setStyleGrade(v)}
            />
          </HStack>
          <TextInput
            label="Ghi chú vision"
            value={visionNotes}
            onChange={v => setVisionNotes(v)}
          />
          <HStack gap={2}>
            <Button
              label={busy === 'vision' ? 'Đang ghi…' : 'Ghi điểm vision'}
              variant="secondary"
              size="sm"
              isLoading={busy === 'vision'}
              isDisabled={busy !== null}
              clickAction={saveVision}
            />
            <Button
              label="Thu gọn"
              variant="ghost"
              size="sm"
              onClick={() => setOpen(false)}
            />
          </HStack>
        </VStack>
      )}
      {!hasImage && (
        <HStack gap={2}>
          <Button
            label="Thu gọn"
            variant="ghost"
            size="sm"
            onClick={() => setOpen(false)}
          />
        </HStack>
      )}
    </VStack>
  );
}

/**
 * The draft's image layer. Planning the slots and filling them
 * library-first are the admin's bulk actions; since round 10 the
 * panel also runs the deterministic image check on demand and
 * carries the per-slot actions (set_image assignment and the
 * paste-in of vision grades the host AI produced) — it displays
 * and records, it never generates or grades by itself.
 */
export function DraftImagesPanel({
  draftId,
  plan,
  images,
  manifest,
  manifestError,
  thumbSrcs,
}: {
  draftId: string;
  plan: ImagePlanItem[];
  images: Record<string, DraftImageEntry>;
  manifest: ImageManifest | null;
  manifestError: string | null;
  thumbSrcs: Record<string, string | null>;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState<'plan' | 'fulfil' | 'check' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fulfilReport, setFulfilReport] = useState<FulfilResult | null>(
    null,
  );
  const [checkResult, setCheckResult] = useState<ImageCheckResult | null>(
    null,
  );

  const runCheck = async () => {
    setError(null);
    setBusy('check');
    try {
      const result = await postJson('/api/images/check', {
        draftId,
        complete: true,
      });
      const err = errorOf(result);
      if (err) return setError(err);
      setCheckResult(result as unknown as ImageCheckResult);
    } finally {
      setBusy(null);
    }
  };

  const fulfilledCount = plan.filter(
    item => (images[item.id]?.ref ?? '').trim() !== '',
  ).length;
  const unfilled = plan.length - fulfilledCount;

  const run = async (kind: 'plan' | 'fulfil') => {
    setError(null);
    setBusy(kind);
    try {
      const result = await postJson(`/api/images/${kind}`, {draftId});
      const err = errorOf(result);
      if (err) return setError(err);
      if (kind === 'fulfil') {
        setFulfilReport(result as unknown as FulfilResult);
      }
      router.refresh();
    } finally {
      setBusy(null);
    }
  };

  if (plan.length === 0) {
    return (
      <VStack gap={2}>
        <Text type="supporting" color="secondary" display="block">
          Bài chưa có kế hoạch ảnh. Lập kế hoạch để core chia ô ảnh
          (một ảnh bìa + một ảnh mỗi mục) với prompt đã khóa văn
          phong của brand — sau đó mới điền ảnh từ thư viện được.
        </Text>
        {manifestError && (
          <Banner status="error" title="Lỗi" description={manifestError} />
        )}
        {error && <Banner status="error" title="Lỗi" description={error} />}
        <HStack gap={2}>
          <Button
            label={busy === 'plan' ? 'Đang lập…' : 'Lập kế hoạch ảnh'}
            variant="primary"
            size="sm"
            isLoading={busy === 'plan'}
            clickAction={() => run('plan')}
          />
        </HStack>
      </VStack>
    );
  }

  const issuesBySlot = new Map<string, string[]>();
  const flagsBySlot = new Map<string, string[]>();
  for (const issue of manifest?.issues ?? []) {
    const list = issuesBySlot.get(issue.image_id) ?? [];
    list.push(issue.detail);
    issuesBySlot.set(issue.image_id, list);
  }
  for (const flag of manifest?.flagged ?? []) {
    const list = flagsBySlot.get(flag.image_id) ?? [];
    list.push(flag.detail);
    flagsBySlot.set(flag.image_id, list);
  }

  return (
    <VStack gap={3}>
      {manifest ? (
        <Banner
          status={manifest.ready ? 'success' : 'warning'}
          title={
            manifest.ready
              ? `Manifest sẵn sàng xuất WordPress — ${manifest.manifest.length} ảnh`
              : `Đã có ảnh ${fulfilledCount}/${plan.length} ô · ${manifest.issues.length} lỗi cần xử lý`
          }
          description={
            manifest.ready
              ? undefined
              : 'Lớp ảnh chỉ tư vấn — không đổi phán quyết của cổng chất lượng.'
          }
        />
      ) : (
        manifestError && (
          <Banner status="error" title="Lỗi" description={manifestError} />
        )
      )}
      {error && <Banner status="error" title="Lỗi" description={error} />}
      {fulfilReport && (
        <Banner
          status={
            fulfilReport.needs_generation.length === 0
              ? 'success'
              : 'warning'
          }
          title={`Đã điền ${fulfilReport.fulfilled.length} ô từ thư viện · ${fulfilReport.needs_generation.length} ô chưa có ảnh phù hợp`}
          description={
            fulfilReport.needs_generation.length > 0
              ? 'Các ô chưa điền cần tạo ảnh mới — việc của người viết / ứng dụng chủ, admin không tự tạo ảnh.'
              : undefined
          }
        />
      )}

      <VStack gap={3}>
        {plan.map(item => {
          const entry = images[item.id];
          const hasImage = (entry?.ref ?? '').trim() !== '';
          const vc = entry?.vision_check;
          return (
            <HStack key={item.id} gap={3} vAlign="start">
              <Thumbnail
                src={hasImage ? (thumbSrcs[item.id] ?? undefined) : undefined}
                alt={entry?.alt ?? item.purpose ?? item.id}
                label={item.id}
              />
              <VStack gap={1}>
                <HStack gap={2} wrap="wrap" vAlign="center">
                  <Text weight="semibold">{slotTitle(item)}</Text>
                  {hasImage ? (
                    <Badge
                      label={
                        entry?.from_library
                          ? `Từ thư viện · ${entry.from_library}`
                          : (SOURCE_LABELS[entry?.source ?? ''] ??
                            entry?.source ??
                            'Đã có ảnh')
                      }
                      variant={entry?.from_library ? 'info' : 'success'}
                    />
                  ) : (
                    <Badge label="Chưa có ảnh" variant="warning" />
                  )}
                  {hasImage &&
                    (vc ? (
                      <Badge
                        label={`Vision ${vc.content_grade}/2 · ${vc.style_grade}/2`}
                        variant={
                          vc.content_grade === 0 || vc.style_grade === 0
                            ? 'error'
                            : 'success'
                        }
                      />
                    ) : (
                      <Badge label="Chưa chấm vision" variant="neutral" />
                    ))}
                </HStack>
                {hasImage ? (
                  <>
                    <Text type="supporting" display="block">
                      {entry?.filename}
                      {entry?.alt &&
                        ` · Alt: ${entry.alt}${entry.alt_suggested ? ' (alt gợi ý — người viết nên thay bằng alt nhìn từ ảnh thật)' : ''}`}
                    </Text>
                    {vc?.notes && (
                      <Text
                        type="supporting"
                        color="secondary"
                        display="block">
                        Ghi chú vision: {vc.notes}
                      </Text>
                    )}
                  </>
                ) : (
                  <Text type="supporting" color="secondary" display="block">
                    {item.aspect &&
                      `Tỉ lệ ${item.aspect} · tối đa ${item.size_budget_kb ?? '—'}KB`}
                  </Text>
                )}
                {(issuesBySlot.get(item.id) ?? []).map((d, i) => (
                  <Text key={`i${i}`} type="supporting" display="block">
                    Lỗi: {d}
                  </Text>
                ))}
                {(flagsBySlot.get(item.id) ?? []).map((d, i) => (
                  <Text
                    key={`f${i}`}
                    type="supporting"
                    color="secondary"
                    display="block">
                    Lưu ý: {d}
                  </Text>
                ))}
                <SlotActions draftId={draftId} item={item} entry={entry} />
              </VStack>
            </HStack>
          );
        })}
      </VStack>

      <HStack gap={2} wrap="wrap">
        {unfilled > 0 && (
          <Button
            label={
              busy === 'fulfil'
                ? 'Đang điền…'
                : `Điền ${unfilled} ô trống từ thư viện`
            }
            variant="secondary"
            size="sm"
            isLoading={busy === 'fulfil'}
            clickAction={() => run('fulfil')}
          />
        )}
        <Button
          label={busy === 'check' ? 'Đang kiểm tra…' : 'Chạy kiểm tra ảnh'}
          variant="secondary"
          size="sm"
          isLoading={busy === 'check'}
          clickAction={runCheck}
        />
      </HStack>
      {checkResult && (
        <VStack gap={1}>
          <Banner
            status={checkResult.ok ? 'success' : 'warning'}
            title={
              checkResult.ok
                ? 'Kiểm tra ảnh: không có lỗi cứng'
                : `Kiểm tra ảnh: ${checkResult.issues.length} lỗi, ${checkResult.flagged.length} lưu ý`
            }
            description="Kiểm tra đầy đủ: ô chưa điền tính là thiếu ảnh, ảnh chưa chấm vision bị gắn cờ. Lớp ảnh chỉ tư vấn — không đổi phán quyết của cổng."
          />
          {checkResult.issues.map((issue, i) => (
            <Text key={`ci${i}`} type="supporting" display="block">
              <Badge label={issue.type} variant="error" /> Ô {issue.image_id}
              : {issue.detail}
            </Text>
          ))}
          {checkResult.flagged.map((issue, i) => (
            <Text
              key={`cf${i}`}
              type="supporting"
              color="secondary"
              display="block">
              <Badge label={issue.type} variant="warning" /> Ô {issue.image_id}
              : {issue.detail}
            </Text>
          ))}
        </VStack>
      )}
    </VStack>
  );
}
