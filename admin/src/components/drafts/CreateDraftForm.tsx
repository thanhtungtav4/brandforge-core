'use client';

import {useState} from 'react';
import {useRouter} from 'next/navigation';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Selector} from '@astryxdesign/core/Selector';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import type {BriefInput, BriefValidation} from '@/lib/core/tools';
import {errorOf, postJson} from '@/lib/ui';

/**
 * Create a draft from a brief, in the admin (round 10). The
 * brief carries only the fields the core's schema consumes.
 * Discipline mirrors the host flow: validate FIRST — a brief
 * the core refuses (e.g. it asks for a prohibited claim) is
 * never turned into a draft; the refusal is shown, not routed
 * around.
 */
export function CreateDraftForm({
  brands,
  formats,
  initialBrand,
  initiallyOpen = false,
}: {
  brands: Array<{brandId: string; name: string}>;
  formats: string[];
  initialBrand?: string;
  initiallyOpen?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(initiallyOpen);
  const [advanced, setAdvanced] = useState(false);
  const [brandId, setBrandId] = useState(brands.some(b => b.brandId === initialBrand) ? initialBrand! : (brands[0]?.brandId ?? ''));
  const [topic, setTopic] = useState('');
  const [title, setTitle] = useState('');
  const [keyword, setKeyword] = useState('');
  const [format, setFormat] = useState(
    formats.includes('blog') ? 'blog' : (formats[0] ?? 'blog'),
  );
  const [intent, setIntent] = useState('');
  const [personaId, setPersonaId] = useState('');
  const [styleProfileId, setStyleProfileId] = useState('');
  const [validation, setValidation] = useState<BriefValidation | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<'validate' | 'create' | null>(null);

  const brief = (): BriefInput => {
    const b: BriefInput = {topic: topic.trim(), format};
    if (brandId) b.brand_id = brandId;
    if (title.trim()) b.title = title.trim();
    b.keyword = keyword.trim() || topic.trim();
    if (intent.trim()) b.intent = intent.trim();
    if (personaId.trim()) b.persona_id = personaId.trim();
    if (styleProfileId.trim()) b.style_profile_id = styleProfileId.trim();
    return b;
  };

  const runValidate = async (): Promise<BriefValidation | null> => {
    const res = await postJson('/api/drafts/validate-brief', {
      brief: brief(),
    });
    const err = errorOf(res);
    if (err) {
      setError(err);
      return null;
    }
    const v = res as unknown as BriefValidation;
    setValidation(v);
    return v;
  };

  const validate = async () => {
    setError(null);
    setValidation(null);
    setBusy('validate');
    try {
      await runValidate();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể kiểm tra. Hãy thử lại.');
    } finally {
      setBusy(null);
    }
  };

  const create = async () => {
    setError(null);
    setBusy('create');
    try {
      const v = await runValidate();
      if (!v) return;
      if (!v.valid) {
        setError(
          'Brief chưa hợp lệ — sửa theo kết quả kiểm tra bên dưới rồi mới tạo bài.',
        );
        return;
      }
      const res = await postJson('/api/drafts/create', {brief: brief()});
      const err = errorOf(res);
      if (err) return setError(err);
      const created = res as unknown as {draft_id: string};
      router.push(`/drafts/${created.draft_id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể tạo bài. Hãy kiểm tra kết nối và thử lại.');
    } finally {
      setBusy(null);
    }
  };

  if (!open) {
    return (
      <HStack gap={2}>
        <Button
          label="Tạo bài mới"
          variant="primary"
          size="sm"
          clickAction={() => setOpen(true)}
        />
      </HStack>
    );
  }

  return (
    <VStack gap={2}>
      <HStack gap={2} wrap="wrap">
        <Selector
          label="Brand"
          value={brandId}
          options={brands.map(b => ({value: b.brandId, label: b.name}))}
          onChange={v => {setBrandId(v); setValidation(null);}}
        />
      </HStack>
      <TextInput
        label="Từ khóa hoặc chủ đề"
        placeholder="ví dụ: Cách chọn khô cá lóc ngon, không tẩm hóa chất"
        value={topic}
        onChange={v => {setTopic(v); setValidation(null);}}
      />
      <Text type="supporting" color="secondary" display="block">
        Bài viết sẽ dùng cấu hình của brand. Bạn có thể thêm tiêu đề và lựa chọn khác khi cần.
      </Text>
      <Button label={advanced ? 'Ẩn tùy chọn' : 'Tùy chọn thêm'} variant="ghost" size="sm" onClick={() => setAdvanced(v => !v)} />
      {advanced && <VStack gap={2}>
      <Selector label="Định dạng" value={format} options={formats.map(f => ({value: f, label: f}))} onChange={v => setFormat(v)} />
      <HStack gap={2} wrap="wrap">
        <TextInput
          label="Tiêu đề bài (tùy chọn)"
          value={title}
          onChange={v => setTitle(v)}
        />
        <TextInput
          label="Từ khóa chính (tùy chọn)"
          value={keyword}
          onChange={v => setKeyword(v)}
        />
      </HStack>
      <HStack gap={2} wrap="wrap">
        <TextInput
          label="Ý định (intent, tùy chọn)"
          placeholder="ví dụ: hướng dẫn chọn mua"
          value={intent}
          onChange={v => setIntent(v)}
        />
        <TextInput
          label="Persona id (tùy chọn)"
          placeholder="để trống = persona của brand"
          value={personaId}
          onChange={v => setPersonaId(v)}
        />
        <TextInput
          label="Style profile id (tùy chọn)"
          placeholder="để trống = theo kho của brand"
          value={styleProfileId}
          onChange={v => setStyleProfileId(v)}
        />
      </HStack>
      </VStack>}
      {error && <Banner status="error" title="Lỗi" description={error} />}
      {validation && (
        <Banner
          status={validation.valid ? 'success' : 'error'}
          title={
            validation.valid
              ? `Brief hợp lệ — brand ${validation.brand_id}, persona ${validation.persona_id}`
              : `Brief bị từ chối (${validation.status})`
          }
          description={
            validation.valid
              ? validation.instruction
              : `Claim bị cấm được yêu cầu: ${validation.refused_claims.join(', ') || '—'}. ${validation.instruction}`
          }
        />
      )}
      <HStack gap={2}>
        {advanced && <Button
          label={busy === 'validate' ? 'Đang kiểm tra…' : 'Kiểm tra brief'}
          variant="secondary"
          size="sm"
          isLoading={busy === 'validate'}
          isDisabled={!brandId || !topic.trim() || busy !== null}
          clickAction={validate}
        />}
        <Button
          label={busy === 'create' ? 'Đang tạo…' : 'Tạo bài'}
          variant="primary"
          size="sm"
          isLoading={busy === 'create'}
          isDisabled={!brandId || !topic.trim() || busy !== null}
          clickAction={create}
        />
        <Button
          label="Đóng"
          variant="ghost"
          size="sm"
          isDisabled={busy !== null}
          onClick={() => setOpen(false)}
        />
      </HStack>
      <Text type="supporting" color="secondary" display="block">
        Tạo bài chỉ lập bản nháp rỗng (chưa có mục nào) — viết từng
        mục ngay trên trang của bài, hoặc để ứng dụng AI chính viết
        như thường lệ.
      </Text>
    </VStack>
  );
}
