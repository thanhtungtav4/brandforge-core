'use client';

import {useState} from 'react';
import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import type {CraftCard} from '@/lib/core/tools';
import {errorOf, postJson} from '@/lib/ui';

/**
 * Technique-card browser. The core serves cards lorebook-style:
 * they stay dormant until format / intent / keyword triggers
 * fire, at most 3 per retrieval (1 always-on core card + the
 * strongest triggered ones). This browser runs exactly that
 * retrieval — what it shows is what the writing flow would get
 * for the same inputs, not a separate catalogue.
 */

const FORMATS = ['blog', 'product', 'social', 'email', 'comparison'];

function CardView({card}: {card: CraftCard}) {
  const triggers = card.triggers ?? {};
  return (
    <VStack gap={2}>
      <HStack gap={2} vAlign="center" wrap="wrap">
        <Text weight="semibold" display="block">
          {card.name}
        </Text>
        {card.core && <Badge label="Thẻ lõi · luôn bật" variant="info" />}
      </HStack>
      <Text display="block">{card.instruction}</Text>
      {card.good_example && (
        <Text type="supporting" display="block">
          <strong>Ví dụ tốt:</strong> {card.good_example}
        </Text>
      )}
      {card.bad_example && (
        <Text type="supporting" color="secondary" display="block">
          <strong>Ví dụ tránh:</strong> {card.bad_example}
        </Text>
      )}
      <Text type="supporting" color="secondary" display="block">
        {[
          (triggers.formats ?? []).length > 0 &&
            `Định dạng: ${(triggers.formats ?? []).join(', ')}`,
          (triggers.intents ?? []).length > 0 &&
            `Ý định: ${(triggers.intents ?? []).join(', ')}`,
          (triggers.keywords ?? []).length > 0 &&
            `Từ khóa kích hoạt: ${(triggers.keywords ?? []).join(', ')}`,
          card.source_note && `Nguồn: ${card.source_note}`,
        ]
          .filter(Boolean)
          .join(' · ')}
      </Text>
    </VStack>
  );
}

export function CraftCardBrowser({
  initialCards,
}: {
  initialCards: CraftCard[];
}) {
  const [format, setFormat] = useState('blog');
  const [intent, setIntent] = useState('');
  const [query, setQuery] = useState('');
  const [cards, setCards] = useState<CraftCard[]>(initialCards);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [searched, setSearched] = useState(false);

  const search = async (nextFormat: string) => {
    setBusy(true);
    setError(null);
    try {
      const res = await postJson('/api/craft/cards', {
        format: nextFormat,
        intent: intent.trim(),
        query: query.trim(),
      });
      const err = errorOf(res);
      if (err) setError(err);
      else {
        setCards(
          (res as unknown as {cards: CraftCard[]}).cards ?? [],
        );
        setSearched(true);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <VStack gap={3}>
      <Text type="supporting" color="secondary" display="block">
        Thẻ chỉ “thức dậy” khi định dạng, ý định hoặc từ khóa kích
        hoạt khớp — mỗi lượt tối đa 3 thẻ. Chọn định dạng, thêm ý
        định (vd: opening, description, cta) hoặc từ khóa trong
        bài để xem thẻ nào sẽ được cấp cho người viết.
      </Text>
      <HStack gap={2} wrap="wrap">
        {FORMATS.map(f => (
          <Button
            key={f}
            label={f}
            variant={format === f ? 'primary' : 'secondary'}
            size="sm"
            isDisabled={busy}
            onClick={() => {
              setFormat(f);
              void search(f);
            }}
          />
        ))}
      </HStack>
      <HStack gap={2} vAlign="center" wrap="wrap">
        <TextInput
          label="Ý định"
          value={intent}
          onChange={setIntent}
          placeholder="opening · description · cta…"
        />
        <TextInput
          label="Từ khóa / đoạn văn"
          value={query}
          onChange={setQuery}
          placeholder="vd: hương vị, mở bài, giá…"
        />
        <Button
          label={busy ? 'Đang tìm…' : 'Xem thẻ kích hoạt'}
          variant="primary"
          size="sm"
          isLoading={busy}
          isDisabled={busy}
          clickAction={() => void search(format)}
        />
      </HStack>
      {error && (
        <Banner status="error" title="Core báo lỗi" description={error} />
      )}
      {cards.length === 0 ? (
        <EmptyState
          title="Không có thẻ nào kích hoạt"
          description={
            searched
              ? 'Với định dạng / ý định / từ khóa này, core không cấp thẻ nào.'
              : 'Chưa truy hồi được thẻ nào.'
          }
        />
      ) : (
        cards.map(card => <CardView key={card.id} card={card} />)
      )}
    </VStack>
  );
}
