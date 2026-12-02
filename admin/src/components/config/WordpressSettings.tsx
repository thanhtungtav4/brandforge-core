'use client';

import {useState} from 'react';
import {useRouter} from 'next/navigation';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import type {WordpressTarget} from '@/lib/core/tools';
import {errorOf, postJson} from '@/lib/ui';
import {IntegrationCredential} from './IntegrationCredential';

export function WordpressSettings({brandId, target}: {brandId: string; target: WordpressTarget | null}) {
  const router = useRouter();
  const [siteUrl, setSiteUrl] = useState(target?.site_url ?? '');
  const [username, setUsername] = useState(target?.username ?? '');
  const [postType, setPostType] = useState(target?.post_type ?? 'posts');
  const [category, setCategory] = useState(target?.default_category_id?.toString() ?? '');
  const [advanced, setAdvanced] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState(false);
  const save = async () => {
    setError(null); setNotice(false);
    const trimmed = category.trim();
    if (trimmed && (!/^\d+$/.test(trimmed) || !Number.isSafeInteger(Number(trimmed)) || Number(trimmed) <= 0)) {
      setError('Mã chuyên mục phải là số nguyên dương hoặc để trống.'); return;
    }
    setSaving(true);
    try {
      const result = await postJson('/api/wordpress/target', {brandId, siteUrl: siteUrl.trim(), username: username.trim(), postType: postType.trim() || 'posts', defaultCategoryId: trimmed ? Number(trimmed) : null});
      const message = errorOf(result);
      if (message) {setError(message); return;}
      setNotice(true); router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không lưu được. Hãy thử lại.');
    } finally {setSaving(false);}
  };
  return <VStack gap={3}>
    <Text color="secondary">{target?.credentials_configured ? 'Đã có mật khẩu ứng dụng trong core.' : 'Chưa có mật khẩu ứng dụng trong core.'} Bài viết chỉ được xuất thành bản nháp.</Text>
    <TextInput label="Địa chỉ website WordPress" value={siteUrl} onChange={setSiteUrl} placeholder="https://website-cua-brand.vn" />
    <TextInput label="Tên đăng nhập WordPress" value={username} onChange={setUsername} />
    <IntegrationCredential kind="wordpress" brandId={brandId} />
    <Button label={advanced ? 'Ẩn tùy chọn WordPress' : 'Tùy chọn WordPress'} variant="ghost" size="sm" onClick={() => setAdvanced(v => !v)} />
    {advanced && <VStack gap={2}>
      <TextInput label="Loại bài viết (REST)" value={postType} onChange={setPostType} />
      <TextInput label="Mã chuyên mục mặc định" value={category} onChange={setCategory} />
      <Text type="supporting" color="secondary">Để trống mã chuyên mục nếu không muốn đặt mặc định.</Text>
    </VStack>}
    {error && <Banner status="error" title="Chưa lưu được WordPress" description={error} />}
    {notice && <Banner status="success" title="Đã lưu cấu hình WordPress" />}
    <HStack><Button label={saving ? 'Đang lưu…' : 'Lưu cấu hình WordPress'} variant="secondary" isLoading={saving} isDisabled={saving || !siteUrl.trim() || !username.trim()} clickAction={save} /></HStack>
  </VStack>;
}
