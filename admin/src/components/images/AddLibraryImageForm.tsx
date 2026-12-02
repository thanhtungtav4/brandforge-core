'use client';

import {useState} from 'react';
import {useRouter} from 'next/navigation';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {FileInput} from '@astryxdesign/core/FileInput';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Selector} from '@astryxdesign/core/Selector';
import {Text} from '@astryxdesign/core/Text';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {errorOf, postJson} from '@/lib/ui';

const SOURCE_OPTIONS = [
  {value: 'client', label: 'Ảnh khách (ảnh thật)'},
  {value: 'ai', label: 'Ảnh AI (giữ lại tái dùng)'},
];

/**
 * Add one image to the brand's library. The core stores the ref +
 * metadata only — the file itself stays where it is. The core's
 * ONE replace path is also this form: adding the same ref +
 * description again replaces the entry (keeping its AI tags and
 * dimensions unless new ones are passed), which is how a
 * description or human tags get corrected. There is no separate
 * edit screen because the core has no separate edit path.
 */
export function AddLibraryImageForm({brandId}: {brandId: string}) {
  const router = useRouter();
  const [ref, setRef] = useState('');
  const [description, setDescription] = useState('');
  const [tags, setTags] = useState('');
  const [source, setSource] = useState('client');
  const [width, setWidth] = useState('');
  const [height, setHeight] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  // Upload path (Codex review 23 Nov): pick a file instead of
  // typing a server path. The file lands in the core's image
  // inbox under this brand and the entry is registered with that
  // path — description/tags/source below are shared by both paths.
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploaded, setUploaded] = useState(false);

  const ready = ref.trim() !== '' && description.trim() !== '';
  const uploadReady = uploadFile !== null && description.trim() !== '';

  const submitUpload = async () => {
    if (!uploadFile) return;
    setError(null);
    setUploaded(false);
    setUploading(true);
    try {
      const form = new FormData();
      form.set('brandId', brandId);
      form.set('description', description.trim());
      form.set('tags', tags);
      form.set('source', source);
      form.set('file', uploadFile);
      const res = await fetch('/api/images/library/upload', {
        method: 'POST',
        body: form,
      });
      const data = (await res.json().catch(() => ({}))) as Record<
        string,
        unknown
      >;
      const err = errorOf(data);
      if (err) return setError(err);
      setUploaded(true);
      setUploadFile(null);
      setDescription('');
      setTags('');
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setUploading(false);
    }
  };

  const submit = async () => {
    setError(null);
    setSaved(false);
    setSaving(true);
    try {
      const result = await postJson('/api/images/library/add', {
        brandId,
        ref: ref.trim(),
        description: description.trim(),
        tags: tags
          .split(',')
          .map(s => s.trim())
          .filter(s => s.length > 0),
        source,
        width: Number(width) || 0,
        height: Number(height) || 0,
      });
      const err = errorOf(result);
      if (err) return setError(err);
      setSaved(true);
      setRef('');
      setDescription('');
      setTags('');
      setWidth('');
      setHeight('');
      router.refresh();
    } finally {
      setSaving(false);
    }
  };

  return (
    <VStack gap={3}>
      <Text weight="semibold" display="block">
        Cách 1 — tải file lên
      </Text>
      <Text type="supporting" color="secondary" display="block">
        Chọn file ảnh trên máy: file được lưu vào hộp thư ảnh của
        core (data/image_library_inbox của brand này) rồi đăng ký
        vào thư viện bằng đường dẫn đó. Điền mô tả, tag và nguồn ở
        dưới trước khi bấm tải lên — các trường đó dùng chung cho cả
        hai cách. Tối đa 15 MB; nhận webp, png, jpg, jpeg, gif, avif.
      </Text>
      <FileInput
        label="File ảnh"
        value={uploadFile}
        accept=".webp,.png,.jpg,.jpeg,.gif,.avif"
        maxSize={15 * 1024 * 1024}
        onChange={f => setUploadFile(f instanceof File ? f : null)}
      />
      {uploaded && (
        <Banner status="success" title="Đã tải lên và thêm vào thư viện" />
      )}
      <HStack gap={2}>
        <Button
          label={uploading ? 'Đang tải lên…' : 'Tải lên & thêm vào thư viện'}
          variant="primary"
          isLoading={uploading}
          isDisabled={!uploadReady}
          clickAction={submitUpload}
        />
      </HStack>
      <Text weight="semibold" display="block">
        Cách 2 — ref có sẵn (đường dẫn / URL)
      </Text>
      <Text type="supporting" color="secondary" display="block">
        Ref là đường dẫn file trên máy này hoặc URL — core chỉ lưu
        ref và mô tả, không chép file ảnh. Thêm lại cùng ref + mô tả
        là thay thế entry (giữ nguyên tag AI đã có): đó là cách sửa
        mô tả/tag người gắn.
      </Text>
      <TextInput
        label="Ref (đường dẫn file hoặc URL)"
        placeholder="vd: /home/.../trials/images/anh.webp hoặc https://…"
        value={ref}
        onChange={v => setRef(v)}
      />
      <TextArea
        label="Mô tả ảnh"
        description="Viết như một chú thích: ảnh cho thấy gì. Xếp hạng thư viện và gợi ý alt đều đọc mô tả này."
        placeholder="vd: Hủ mắm cá lóc nguyên con trên bàn gỗ, cạnh lá chuối…"
        value={description}
        rows={2}
        onChange={v => setDescription(v)}
      />
      <TextInput
        label="Tag người gắn (cách nhau dấu phẩy)"
        placeholder="vd: mắm cá lóc, hủ đất"
        value={tags}
        onChange={v => setTags(v)}
      />
      <HStack gap={3} vAlign="start">
        <Selector
          label="Nguồn ảnh"
          value={source}
          options={SOURCE_OPTIONS}
          onChange={v => v && setSource(v)}
        />
        <TextInput
          label="Rộng (px, tùy chọn)"
          value={width}
          onChange={v => setWidth(v.replace(/[^0-9]/g, ''))}
        />
        <TextInput
          label="Cao (px, tùy chọn)"
          value={height}
          onChange={v => setHeight(v.replace(/[^0-9]/g, ''))}
        />
      </HStack>
      {saved && (
        <Banner status="success" title="Đã thêm ảnh vào thư viện" />
      )}
      {error && <Banner status="error" title="Lỗi" description={error} />}
      <HStack gap={2}>
        <Button
          label={saving ? 'Đang thêm…' : 'Thêm vào thư viện'}
          variant="primary"
          isLoading={saving}
          isDisabled={!ready}
          clickAction={submit}
        />
      </HStack>
    </VStack>
  );
}
