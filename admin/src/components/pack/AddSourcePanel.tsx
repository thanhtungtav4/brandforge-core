'use client';

import {useState} from 'react';
import {useRouter} from 'next/navigation';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {Heading, Text} from '@astryxdesign/core/Text';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Selector} from '@astryxdesign/core/Selector';
import {Switch} from '@astryxdesign/core/Switch';
import {TextInput} from '@astryxdesign/core/TextInput';
import type {AddSourceResult, BuildProposalsResult} from '@/lib/core/tools';
import {SOURCE_KIND_LABELS} from '@/lib/labels';
import {errorOf, postJson} from '@/lib/ui';

/**
 * The pack's way IN (review M2): add a source, and build the
 * deterministic proposals from the brand's own fetched pages —
 * a pack can now go from empty to reviewable without leaving
 * this page. Fetching runs through the core's fetch_site.py CLI
 * (see /api/pack/add-source); decisions stay per item below.
 */
export function AddSourcePanel({brandId}: {brandId: string}) {
  const router = useRouter();
  const [url, setUrl] = useState('');
  const [kind, setKind] = useState('own');
  const [basis, setBasis] = useState('');
  const [fetchPages, setFetchPages] = useState(true);
  const [verdict, setVerdict] = useState('accept');
  const [reason, setReason] = useState('');
  const [adding, setAdding] = useState(false);
  const [building, setBuilding] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const addSource = async () => {
    setError(null);
    setMessage(null);
    setAdding(true);
    try {
      const result = await postJson('/api/pack/add-source', {
        brandId,
        url: url.trim(),
        kind,
        legitimacyBasis: basis.trim(),
        qualityVerdict: verdict,
        qualityReason: verdict === 'reject' ? reason.trim() : '',
        fetchPages: kind === 'own' && fetchPages && verdict === 'accept',
      });
      const err = errorOf(result);
      if (err) {
        setError(err);
        return;
      }
      const source = result as unknown as AddSourceResult;
      setMessage(
        source.page_count > 0
          ? `Đã thêm nguồn — đã tải ${source.page_count} trang. Bấm “Dựng đề xuất” để sinh các mục cấu hình từ các trang này.`
          : 'Đã thêm nguồn vào gói.',
      );
      setUrl('');
      setReason('');
      router.refresh();
    } finally {
      setAdding(false);
    }
  };

  const buildProposals = async () => {
    setError(null);
    setMessage(null);
    setBuilding(true);
    try {
      const result = await postJson('/api/pack/build-proposals', {brandId});
      const err = errorOf(result);
      if (err) {
        setError(err);
        return;
      }
      const built = result as unknown as BuildProposalsResult;
      setMessage(
        built.proposed.length > 0
          ? `Đã dựng ${built.proposed.length} mục đề xuất mới — duyệt từng mục ở phần dưới.`
          : 'Không có mục đề xuất mới nào được dựng.',
      );
      router.refresh();
    } finally {
      setBuilding(false);
    }
  };

  return (
    <Card padding={4}>
      <VStack gap={3}>
        <Heading level={2}>Thêm nguồn & dựng đề xuất</Heading>
        <TextInput
          label="Địa chỉ nguồn (URL)"
          placeholder="https://site-cua-brand.vn"
          value={url}
          onChange={v => setUrl(v)}
        />
        <HStack gap={3} vAlign="center">
          <Selector
            label="Loại nguồn"
            size="sm"
            value={kind}
            options={Object.entries(SOURCE_KIND_LABELS).map(
              ([value, label]) => ({value, label}),
            )}
            onChange={v => v && setKind(v)}
          />
          <Selector
            label="Cổng chất lượng"
            size="sm"
            value={verdict}
            options={[
              {value: 'accept', label: 'Chấp nhận'},
              {value: 'reject', label: 'Loại'},
            ]}
            onChange={v => v && setVerdict(v)}
          />
        </HStack>
        <TextInput
          label="Căn cứ hợp lệ"
          placeholder="Site chính thức của brand / trang của đối thủ / …"
          value={basis}
          onChange={v => setBasis(v)}
        />
        {verdict === 'reject' && (
          <TextInput
            label="Lý do loại"
            placeholder="Vì sao nguồn này không đạt cổng chất lượng"
            value={reason}
            onChange={v => setReason(v)}
          />
        )}
        {kind === 'own' && verdict === 'accept' && (
          <Switch
            label="Tải nội dung các trang của site này"
            description="Cần tải trang mới dựng được đề xuất cấu hình từ nguồn này (tải bằng công cụ fetch_site của core)."
            value={fetchPages}
            onChange={v => setFetchPages(v)}
          />
        )}
        {message && <Banner status="success" title={message} />}
        {error && <Banner status="error" title="Lỗi" description={error} />}
        <HStack gap={2}>
          <Button
            label={
              adding
                ? kind === 'own' && fetchPages && verdict === 'accept'
                  ? 'Đang tải trang & thêm nguồn…'
                  : 'Đang thêm nguồn…'
                : 'Thêm nguồn'
            }
            variant="secondary"
            size="sm"
            isLoading={adding}
            isDisabled={!url.trim() || building}
            clickAction={addSource}
          />
          <Button
            label={building ? 'Đang dựng đề xuất…' : 'Dựng đề xuất từ nguồn của brand'}
            variant="primary"
            size="sm"
            isLoading={building}
            isDisabled={adding}
            clickAction={buildProposals}
          />
        </HStack>
        <Text type="supporting" color="secondary" display="block">
          Dựng đề xuất chỉ dùng các nguồn “site của brand” đã được chấp
          nhận và đã tải trang: hệ thống sinh sẵn mục luật brand cùng các
          claim cần bằng chứng để bạn duyệt từng mục ở phần dưới.
        </Text>
      </VStack>
    </Card>
  );
}
