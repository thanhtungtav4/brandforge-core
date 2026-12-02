'use client';

import {useState} from 'react';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Heading, Text} from '@astryxdesign/core/Text';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {TextInput} from '@astryxdesign/core/TextInput';
import type {SetupDossier} from '@/lib/core/tools';
import {errorOf, postJson} from '@/lib/ui';
import {SetupDossierView} from './SetupDossierView';

/**
 * Brand mới: three inputs, one action. The core reads the site
 * and prepares everything (brand draft, facts draft, research
 * pack, corpus + persona proposals) — the dossier renders in
 * place below the form. Nothing is applied live by preparing.
 */
export function NewBrandForm() {
  const [siteUrl, setSiteUrl] = useState('');
  const [brandId, setBrandId] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [editId, setEditId] = useState(false);
  const [customId, setCustomId] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dossier, setDossier] = useState<SetupDossier | null>(null);

  const submit = async () => {
    setError(null);
    setSubmitting(true);
    try {
      const result = await postJson('/api/brands/setup', {
        siteUrl: siteUrl.trim(),
        brandId: brandId.trim(),
        displayName: displayName.trim(),
      });
      const err = errorOf(result);
      if (err) return setError(err);
      setDossier(result as unknown as SetupDossier);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không thể dựng hồ sơ. Hãy thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <VStack gap={4}>
      <Card padding={4}>
        <VStack gap={3}>
          <TextInput
            label="Tên brand"
            placeholder="Ví dụ: Thương hiệu của bạn"
            value={displayName}
            onChange={v => {
              setDisplayName(v);
              if (!customId) setBrandId(v.toLowerCase().replace(/đ/g, 'd').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, ''));
            }}
          />
          <TextInput
            label="Địa chỉ website của brand"
            placeholder="https://site-cua-brand.vn"
            value={siteUrl}
            onChange={v => setSiteUrl(v)}
          />
          <Text type="supporting" color="secondary" display="block">Mã brand: {brandId || 'sẽ tạo từ tên'} · Mã không đổi sau khi tạo.</Text>
          <Button label={editId ? 'Ẩn sửa mã' : 'Sửa mã brand'} variant="ghost" size="sm" onClick={() => setEditId(v => !v)} />
          {editId && <TextInput label="Mã brand" description="Chữ thường, số và dấu gạch ngang." value={brandId} onChange={v => {setCustomId(true); setBrandId(v);}} />}
          {error && <Banner status="error" title="Lỗi" description={error} />}
          <HStack gap={2}>
            <Button
              label={submitting ? 'Đang dựng hồ sơ…' : 'Dựng hồ sơ brand'}
              variant="primary"
              isLoading={submitting}
              isDisabled={!siteUrl.trim() || !displayName.trim() || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(brandId)}
              clickAction={submit}
            />
          </HStack>
        </VStack>
      </Card>

      {dossier && (
        <Card padding={4}>
          <VStack gap={3}>
            <Heading level={2}>
              Hồ sơ dựng brand — {dossier.display_name || dossier.brand_id}
            </Heading>
            <SetupDossierView dossier={dossier} />
          </VStack>
        </Card>
      )}
    </VStack>
  );
}
