'use client';

import {useState} from 'react';
import {useRouter} from 'next/navigation';
import {Banner} from '@astryxdesign/core/Banner';
import {HStack} from '@astryxdesign/core/Layout';
import {Selector} from '@astryxdesign/core/Selector';
import {Text} from '@astryxdesign/core/Text';
import {errorOf, postJson} from '@/lib/ui';

/** Selector value for "no corpus" — offered only when the brand
 * currently has a choice; selecting it clears the choice in the
 * core (clear_corpus_choice) instead of setting a new one. */
const NO_CORPUS = '__none__';

/**
 * Per-brand corpus choice — one of the two outcome-changing
 * settings in this app. Corpora are registered once at system
 * level; a brand just picks which one it follows, and the choice
 * is version-pinned by the core. A brand that has a choice can
 * also clear it ("Không dùng kho nào") — the core removes both
 * the choice record and the pack-apply stamp on the brand draft.
 */
export function CorpusChoiceControl({
  brandId,
  brandName,
  current,
  corpora,
}: {
  brandId: string;
  brandName?: string;
  current: {corpus_id: string; version: number} | null;
  corpora: Array<{corpus_id: string; version: number; word_count: number}>;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState<string | null>(null);
  const [pending, setPending] = useState<string | null>(null);

  const value = current
    ? `${current.corpus_id}@${current.version}`
    : '';

  const onChange = async (next: string) => {
    setError(null);
    setSaved(null);
    if (next === NO_CORPUS) {
      setPending('Đang bỏ gắn kho…');
      try {
        const result = await postJson('/api/corpus-choice/clear', {
          brandId,
        });
        const err = errorOf(result);
        if (err) return setError(err);
        setSaved('Đã bỏ gắn kho — brand này không dùng kho nào.');
        router.refresh();
      } finally {
        setPending(null);
      }
      return;
    }
    setPending('Đang lưu…');
    try {
      const [corpusId, version] = next.split('@');
      const result = await postJson('/api/corpus-choice', {
        brandId,
        corpusId,
        version: Number(version),
      });
      const err = errorOf(result);
      if (err) return setError(err);
      setSaved(`Đã gắn ${corpusId} (bản ${version}) cho brand này.`);
      router.refresh();
    } finally {
      setPending(null);
    }
  };

  return (
    <>
      <HStack gap={2} vAlign="center">
        <Text weight="semibold">{brandName ?? brandId}</Text>
        <Selector
          label={`Kho cho ${brandName ?? brandId}`}
          isLabelHidden
          size="sm"
          value={value}
          placeholder="Chưa chọn kho"
          isDisabled={pending !== null}
          options={[
            ...(current
              ? [{value: NO_CORPUS, label: 'Không dùng kho nào'}]
              : []),
            ...corpora.map(c => ({
              value: `${c.corpus_id}@${c.version}`,
              label: `${c.corpus_id} · bản ${c.version} · ${c.word_count.toLocaleString('vi-VN')} từ`,
            })),
          ]}
          onChange={onChange}
        />
        {pending && (
          <Text type="supporting" color="secondary">
            {pending}
          </Text>
        )}
      </HStack>
      {saved && <Banner status="success" title={saved} />}
      {error && <Banner status="error" title="Lỗi" description={error} />}
    </>
  );
}
