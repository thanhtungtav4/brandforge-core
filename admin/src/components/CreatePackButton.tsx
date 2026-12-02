'use client';

import {useState} from 'react';
import {useRouter} from 'next/navigation';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {VStack} from '@astryxdesign/core/Layout';
import {errorOf, postJson} from '@/lib/ui';

export function CreatePackButton({brandId}: {brandId: string}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);

  const create = async () => {
    setError(null);
    setCreating(true);
    try {
      const result = await postJson('/api/pack/create', {brandId});
      const err = errorOf(result);
      if (err) return setError(err);
      router.refresh();
    } finally {
      setCreating(false);
    }
  };

  return (
    <VStack gap={2}>
      {error && <Banner status="error" title="Lỗi" description={error} />}
      <Button
        label={creating ? 'Đang tạo gói…' : 'Tạo gói nghiên cứu mới'}
        variant="primary"
        isLoading={creating}
        clickAction={create}
      />
    </VStack>
  );
}
