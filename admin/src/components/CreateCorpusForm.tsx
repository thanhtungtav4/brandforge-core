'use client';

import {useState} from 'react';
import {useRouter} from 'next/navigation';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Selector} from '@astryxdesign/core/Selector';
import {Text} from '@astryxdesign/core/Text';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import type {Corpus, StyleProfileSummary} from '@/lib/core/tools';
import {errorOf, postJson} from '@/lib/ui';

/** Corpus kinds the core registry accepts (loaders.CORPUS_KINDS),
 * with Vietnamese labels for the form. */
const KIND_OPTIONS = [
  {value: 'press', label: 'Báo chí'},
  {value: 'literature', label: 'Văn học'},
  {value: 'genre', label: 'Thể loại / chuyên đề'},
  {value: 'other', label: 'Khác'},
];

const MODE_OPTIONS = [
  {value: 'existing', label: 'Dùng hồ sơ văn phong đã có'},
  {value: 'samples', label: 'Trích xuất hồ sơ mới từ bài mẫu'},
];

const MIN_SAMPLES = 3;

/**
 * Đăng ký kho văn phong mới (gap #8) — the one form that creates a
 * system-level corpus. The legitimacy basis is required because it
 * is the corpus's right-to-use record; the core refuses a corpus
 * without one. On the samples path the core extracts the profile
 * itself (excerpts are never stored for corpora — statistics and
 * traits only, enforced server-side, so this form has no such
 * toggle) and the word/sample counts are its measured ones.
 */
export function CreateCorpusForm({
  profiles,
}: {
  profiles: StyleProfileSummary[];
}) {
  const router = useRouter();
  const [corpusId, setCorpusId] = useState('');
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState('genre');
  const [version, setVersion] = useState('1');
  const [basis, setBasis] = useState('');
  const [mode, setMode] = useState('existing');
  const [profileId, setProfileId] = useState('');
  const [wordCount, setWordCount] = useState('');
  const [sampleCount, setSampleCount] = useState('');
  const [profileName, setProfileName] = useState('');
  const [samples, setSamples] = useState<string[]>(['', '', '']);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<Corpus | null>(null);

  const usableSamples = samples.filter(s => s.trim().length > 0);
  const ready =
    corpusId.trim() !== '' &&
    title.trim() !== '' &&
    basis.trim() !== '' &&
    Number(version) >= 1 &&
    (mode === 'existing'
      ? profileId !== ''
      : profileName.trim() !== '' && usableSamples.length >= MIN_SAMPLES);

  const setSample = (index: number, value: string) =>
    setSamples(prev => prev.map((s, i) => (i === index ? value : s)));

  const submit = async () => {
    setError(null);
    setDone(null);
    setSubmitting(true);
    try {
      const result = await postJson('/api/corpora', {
        corpusId: corpusId.trim(),
        version: Number(version) || 0,
        title: title.trim(),
        kind,
        legitimacyBasis: basis.trim(),
        mode,
        profileId,
        wordCount: Number(wordCount) || 0,
        sampleCount: Number(sampleCount) || 0,
        profileName: profileName.trim(),
        samples: usableSamples,
      });
      const err = errorOf(result);
      if (err) return setError(err);
      setDone(result as unknown as Corpus);
      router.refresh();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <VStack gap={3}>
      <TextInput
        label="Mã kho (corpus id)"
        description="Chữ thường, số và dấu gạch ngang — đăng ký một lần ở cấp hệ thống, không ghi đè về sau."
        placeholder="vd: van-hoc-song-nuoc"
        value={corpusId}
        onChange={v => setCorpusId(v)}
      />
      <TextInput
        label="Tên kho"
        placeholder="vd: Văn học sông nước miền Tây"
        value={title}
        onChange={v => setTitle(v)}
      />
      <HStack gap={3} vAlign="start">
        <Selector
          label="Loại kho"
          value={kind}
          options={KIND_OPTIONS}
          onChange={v => v && setKind(v)}
        />
        <TextInput
          label="Phiên bản"
          description="Kho mới bắt đầu ở bản 1."
          value={version}
          onChange={v => setVersion(v.replace(/[^0-9]/g, ''))}
        />
      </HStack>
      <TextArea
        label="Căn cứ hợp lệ (bắt buộc)"
        description="Văn bản trong kho lấy từ đâu và vì sao được quyền dùng — hồ sơ hợp lệ của kho, core từ chối kho không có căn cứ này."
        placeholder="vd: Tác phẩm hết hạn bản quyền, kênh chính thức của tác giả…"
        value={basis}
        rows={2}
        onChange={v => setBasis(v)}
      />
      <Selector
        label="Nguồn hồ sơ văn phong"
        value={mode}
        options={MODE_OPTIONS}
        onChange={v => v && setMode(v)}
      />

      {mode === 'existing' ? (
        <VStack gap={3}>
          <Selector
            label="Hồ sơ văn phong"
            placeholder="Chọn một hồ sơ đã có"
            value={profileId}
            options={profiles
              .filter(p => !p.corrupt)
              .map(p => ({
                value: p.id,
                label: `${p.name || p.id} · ${p.sample_count} mẫu · ${p.total_words.toLocaleString('vi-VN')} từ`,
              }))}
            onChange={v => v && setProfileId(v)}
          />
          <HStack gap={3} vAlign="start">
            <TextInput
              label="Số từ của kho"
              description="Số đo thật của toàn bộ văn bản trong kho."
              value={wordCount}
              onChange={v => setWordCount(v.replace(/[^0-9]/g, ''))}
            />
            <TextInput
              label="Số bài mẫu"
              value={sampleCount}
              onChange={v => setSampleCount(v.replace(/[^0-9]/g, ''))}
            />
          </HStack>
        </VStack>
      ) : (
        <VStack gap={3}>
          <TextInput
            label="Tên hồ sơ mới"
            description="Core trích xuất dấu vân văn phong từ các bài mẫu — chỉ giữ số liệu và đặc điểm, không lưu đoạn văn của bài mẫu."
            placeholder="vd: Văn phong sông nước"
            value={profileName}
            onChange={v => setProfileName(v)}
          />
          {samples.map((sample, i) => (
            <TextArea
              key={i}
              label={`Bài mẫu ${i + 1}`}
              placeholder="Dán nguyên văn một bài mẫu của kho…"
              value={sample}
              rows={6}
              onChange={v => setSample(i, v)}
            />
          ))}
          <HStack gap={2} vAlign="center">
            <Button
              label="Thêm bài mẫu"
              variant="secondary"
              clickAction={() => setSamples(prev => [...prev, ''])}
            />
            {samples.length > MIN_SAMPLES && (
              <Button
                label="Bớt bài mẫu cuối"
                variant="secondary"
                clickAction={() => setSamples(prev => prev.slice(0, -1))}
              />
            )}
            <Text type="supporting" color="secondary">
              Đã có {usableSamples.length} bài mẫu — cần tối thiểu{' '}
              {MIN_SAMPLES} bài khác nhau. Số từ và số mẫu của kho do
              core tự đo từ các bài này.
            </Text>
          </HStack>
        </VStack>
      )}

      {done && (
        <Banner
          status="success"
          title={`Đã đăng ký kho ${done.id}`}
          description={`Hồ sơ ${done.profile_id} · ${done.word_count.toLocaleString('vi-VN')} từ · ${done.sample_count} mẫu. Gắn kho cho brand ở mục bên dưới.`}
        />
      )}
      {error && <Banner status="error" title="Lỗi" description={error} />}
      <HStack gap={2}>
        <Button
          label={submitting ? 'Đang đăng ký…' : 'Đăng ký kho mới'}
          variant="primary"
          isLoading={submitting}
          isDisabled={!ready}
          clickAction={submit}
        />
      </HStack>
    </VStack>
  );
}
