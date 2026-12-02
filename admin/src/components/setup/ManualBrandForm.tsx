'use client';

import {useState} from 'react';
import {useRouter} from 'next/navigation';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Text} from '@astryxdesign/core/Text';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {errorOf, postJson} from '@/lib/ui';

/** The core's brand-id rule (stored_file_stem): the id becomes
 * the store filename, so it must be a lowercase slug — starts
 * with a letter or digit, then letters/digits/hyphens/
 * underscores only. Validated here the same way so the user
 * hears it before the round trip; the core still has the last
 * word and its errors surface verbatim. */
const BRAND_ID_PATTERN = /^[a-z0-9][a-z0-9_-]*$/;

/**
 * Manual brand creation (CRUD-completion round): for a brand
 * with NO website to read — a shop that only sells offline, a
 * client whose site is not public yet. The form assembles the
 * minimal brand draft the core's schema requires (brand id +
 * name, own_site, draft status, empty examples) plus one starter
 * voice field (banned terms); everything else is configured
 * afterwards on the brand's config page, where the full voice
 * editor lives. Lands on that config page on success.
 */
export function ManualBrandForm() {
  const router = useRouter();
  const [brandId, setBrandId] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [bannedTerms, setBannedTerms] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const idValid = BRAND_ID_PATTERN.test(brandId.trim());
  const idError =
    brandId.trim() !== '' && !idValid
      ? 'Mã brand phải là slug chữ thường: bắt đầu bằng chữ hoặc số, chỉ gồm chữ thường, số, dấu gạch ngang và gạch dưới.'
      : null;

  const submit = async () => {
    setError(null);
    setSubmitting(true);
    try {
      const id = brandId.trim();
      const terms = bannedTerms
        .split('\n')
        .map(s => s.trim())
        .filter(Boolean);
      const draft: Record<string, unknown> = {
        brand: {
          id,
          name: displayName.trim(),
          source_type: 'own_site',
          review_status: 'draft',
        },
        voice: terms.length > 0 ? {banned_terms: terms} : {},
        examples: [],
        anti_examples: [],
      };
      const result = await postJson('/api/brands/create-manual', {draft});
      const err = errorOf(result);
      if (err) return setError(err);
      router.push(`/brands/${id}/config`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <VStack gap={3}>
      <Text color="secondary" display="block">
        Cho brand chưa có website để AI đọc — shop chỉ bán offline,
        khách chưa có site công khai. Tạo xong sẽ sang trang cấu
        hình brand để bổ sung giọng, sự kiện và các lớp còn lại.
      </Text>
      <TextInput
        label="Mã brand (brand id)"
        description="Chữ thường, số, gạch ngang — khóa của brand trong hệ thống, không đổi về sau."
        placeholder="vd: tiem-banh-co-ba"
        value={brandId}
        onChange={v => setBrandId(v)}
      />
      {idError && <Banner status="error" title="Mã brand chưa hợp lệ" description={idError} />}
      <TextInput
        label="Tên hiển thị"
        placeholder="vd: Tiệm Bánh Cô Ba"
        value={displayName}
        onChange={v => setDisplayName(v)}
      />
      <TextArea
        label="Từ cấm (không bắt buộc — mỗi dòng một từ/cụm)"
        placeholder={'vd: ngon nhất\nsố 1'}
        value={bannedTerms}
        rows={2}
        onChange={v => setBannedTerms(v)}
      />
      {error && <Banner status="error" title="Lỗi" description={error} />}
      <HStack gap={2}>
        <Button
          label={submitting ? 'Đang tạo…' : 'Tạo brand thủ công'}
          variant="primary"
          isLoading={submitting}
          isDisabled={!idValid || !displayName.trim()}
          onClick={() => void submit()}
        />
      </HStack>
    </VStack>
  );
}
