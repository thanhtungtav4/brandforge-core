'use client';

import {useState} from 'react';
import {useRouter} from 'next/navigation';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Collapsible} from '@astryxdesign/core/Collapsible';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Selector} from '@astryxdesign/core/Selector';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {errorOf, postJson} from '@/lib/ui';

export function GoogleSearchForm({draftId, keyword}: {draftId: string; keyword: string}) {
  const router = useRouter();
  const [country, setCountry] = useState('vn');
  const [language, setLanguage] = useState('vi');
  const [location, setLocation] = useState('Vietnam');
  const [device, setDevice] = useState('mobile');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const search = async () => {
    setBusy(true);
    setError(null);
    try {
      const result = await postJson('/api/seo/search', {
        draftId, country: country.trim(), language: language.trim(), location: location.trim(), device,
      });
      const failure = errorOf(result);
      if (failure) return setError(failure);
      router.refresh();
    } catch {
      setError('Không nhận được kết quả. Tải lại trang để kiểm tra trước khi thử lại.');
    } finally {
      setBusy(false);
    }
  };

  return <VStack gap={2}>
    <Text color="secondary">Tìm “{keyword}” trên Google qua SerpApi. Mỗi lượt tìm sử dụng hạn mức của tài khoản.</Text>
    <Collapsible trigger="Thị trường, địa điểm và thiết bị" defaultIsOpen={false}>
      <VStack gap={2}>
        <HStack gap={2} wrap="wrap">
          <TextInput label="Mã quốc gia" description="Ví dụ vn" value={country} onChange={setCountry} />
          <TextInput label="Mã ngôn ngữ" description="Ví dụ vi" value={language} onChange={setLanguage} />
          <TextInput label="Địa điểm tìm kiếm" value={location} onChange={setLocation} />
        </HStack>
        <Selector label="Thiết bị" value={device} onChange={setDevice}
          options={[{value: 'mobile', label: 'Điện thoại'}, {value: 'desktop', label: 'Máy tính'}, {value: 'tablet', label: 'Máy tính bảng'}]} />
      </VStack>
    </Collapsible>
    {error && <Banner status="error" title="Chưa tìm được kết quả" description={error} />}
    <HStack>
      <Button label={busy ? 'Đang tìm…' : 'Tìm 5 kết quả Google'}
        variant="primary" isLoading={busy} isDisabled={!keyword.trim() || !country.trim() || !language.trim() || !location.trim()}
        clickAction={search} />
    </HStack>
  </VStack>;
}
