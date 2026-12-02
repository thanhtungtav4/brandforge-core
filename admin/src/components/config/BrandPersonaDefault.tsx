'use client';

import {useState} from 'react';
import {useRouter} from 'next/navigation';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {TextInput} from '@astryxdesign/core/TextInput';
import {errorOf, postJson} from '@/lib/ui';

export function BrandPersonaDefault({brandId, current, suggested}: {
  brandId: string;
  current?: string;
  suggested?: string;
}) {
  const router = useRouter();
  const [name, setName] = useState(current ?? suggested ?? '');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const assign = async () => {
    setSaving(true);
    setError(null);
    setSaved(false);
    try {
      const result = await postJson('/api/brands/brand-draft', {
        brandId,
        patch: {brand: {default_persona_id: name.trim()}},
      });
      const failure = errorOf(result);
      if (failure) return setError(failure);
      setSaved(true);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không lưu được persona.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <VStack gap={2}>
      <TextInput
        label="Persona mặc định cho bài mới"
        description="Nhập tên thẻ persona đã lưu."
        value={name}
        onChange={value => {setName(value); setSaved(false);}}
      />
      {error && <Banner status="error" title="Chưa đặt được persona" description={error} />}
      {saved && <Banner status="success" title="Đã đặt persona mặc định" />}
      <HStack>
        <Button
          label="Đặt persona mặc định"
          isDisabled={!name.trim() || name.trim() === current}
          isLoading={saving}
          clickAction={assign}
        />
      </HStack>
    </VStack>
  );
}
