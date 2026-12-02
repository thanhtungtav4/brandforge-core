'use client';

import {useState} from 'react';
import {useRouter} from 'next/navigation';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {errorOf, postJson} from '@/lib/ui';
import {GoogleSearchForm} from './GoogleSearchForm';

/**
 * Create the draft's SEO research profile: the keyword plus the
 * search context the user actually observed on Google. All five
 * context fields are required and the core invents no defaults —
 * the date is prefilled with today only because that is when the
 * search happened; it stays editable. The brand is NOT picked
 * here: the core pins it from the draft's own brief.
 */
export function SeoCreateForm({draftId, initialKeyword = ''}: {
  draftId: string;
  initialKeyword?: string;
}) {
  const router = useRouter();
  const [keyword, setKeyword] = useState(initialKeyword);
  const [market, setMarket] = useState('');
  const [language, setLanguage] = useState('');
  const [location, setLocation] = useState('');
  const [device, setDevice] = useState('');
  const [searchedAt, setSearchedAt] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const ready =
    keyword.trim() &&
    market.trim() &&
    language.trim() &&
    location.trim() &&
    device.trim() &&
    searchedAt.trim();

  const create = async () => {
    setError(null);
    setSaving(true);
    try {
      const res = await postJson('/api/seo/profile', {
        draftId,
        keyword: keyword.trim(),
        searchContext: {
          market: market.trim(),
          language: language.trim(),
          location: location.trim(),
          device: device.trim(),
          searched_at: searchedAt.trim(),
        },
      });
      const err = errorOf(res);
      if (err) return setError(err);
      router.refresh();
    } finally {
      setSaving(false);
    }
  };

  return (
    <VStack gap={2}>
      <Text display="block">
        Bài này chưa có hồ sơ nghiên cứu SEO. Tạo hồ sơ để ghi 5 kết
        quả Google đầu tiên cho một từ khóa, phân tích và duyệt
        outline trước khi xuất — brand được core ghim theo brief của
        bài, không chọn ở đây.
      </Text>
      {initialKeyword && <GoogleSearchForm draftId={draftId} keyword={initialKeyword} />}
      <TextInput
        label="Từ khóa chính"
        placeholder="ví dụ: khô cá lóc"
        value={keyword}
        onChange={v => setKeyword(v)}
      />
      <HStack gap={2} wrap="wrap">
        <TextInput
          label="Thị trường"
          placeholder="ví dụ: Việt Nam (google.com.vn)"
          value={market}
          onChange={v => setMarket(v)}
        />
        <TextInput
          label="Ngôn ngữ tìm kiếm"
          placeholder="ví dụ: Tiếng Việt"
          value={language}
          onChange={v => setLanguage(v)}
        />
        <TextInput
          label="Địa điểm"
          placeholder="ví dụ: TP. Hồ Chí Minh"
          value={location}
          onChange={v => setLocation(v)}
        />
      </HStack>
      <HStack gap={2} wrap="wrap">
        <TextInput
          label="Thiết bị"
          placeholder="ví dụ: điện thoại / máy tính"
          value={device}
          onChange={v => setDevice(v)}
        />
        <TextInput
          label="Ngày tìm kiếm"
          placeholder="2026-11-23"
          value={searchedAt}
          onChange={v => setSearchedAt(v)}
        />
      </HStack>
      <Text type="supporting" color="secondary" display="block">
        Bối cảnh tìm kiếm là dữ kiện bạn quan sát được — hệ thống
        không tự điền thay, vì kết quả Google thay đổi theo nơi,
        thiết bị và thời điểm.
      </Text>
      {error && <Banner status="error" title="Lỗi" description={error} />}
      <HStack gap={2}>
        <Button
          label={saving ? 'Đang tạo…' : 'Tạo hồ sơ SEO'}
          variant="primary"
          size="sm"
          isLoading={saving}
          isDisabled={!ready}
          clickAction={create}
        />
      </HStack>
    </VStack>
  );
}
