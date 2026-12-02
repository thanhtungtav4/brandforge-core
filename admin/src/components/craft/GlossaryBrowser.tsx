'use client';

import {useMemo, useState} from 'react';
import {Badge} from '@astryxdesign/core/Badge';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import type {DomainGlossary} from '@/lib/core/tools';

/**
 * Domain glossary browser: every group + the weak words, with a
 * client-side search over terms, notes and replacements. The
 * data is the core's shipped glossary (read-only here).
 */
export function GlossaryBrowser({
  glossary,
}: {
  glossary: DomainGlossary;
}) {
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const groups = useMemo(
    () => Object.entries(glossary.groups ?? {}),
    [glossary.groups],
  );
  const weakWords = glossary.weak_words ?? [];
  const sensory = new Set(glossary.sensory_groups ?? []);

  const matches = (text: string) => !q || text.toLowerCase().includes(q);
  const visibleGroups = groups
    .map(([key, group]) => ({
      key,
      group,
      terms: (group.terms ?? []).filter(
        t => matches(t.term) || matches(t.note ?? ''),
      ),
    }))
    .filter(g => g.terms.length > 0);
  const visibleWeak = weakWords.filter(
    w => matches(w.word) || matches(w.replace_with),
  );

  return (
    <VStack gap={3}>
      <TextInput
        label="Tìm thuật ngữ"
        value={query}
        onChange={setQuery}
        placeholder="vd: caramel, hậu vị, ngon…"
      />
      {visibleGroups.map(({key, group, terms}) => (
        <VStack key={key} gap={1}>
          <HStack gap={2} vAlign="center">
            <Text weight="semibold" display="block">
              {group.label_vi ?? key}
            </Text>
            {sensory.has(key) && (
              <Badge label="Nhóm cảm quan" variant="neutral" />
            )}
          </HStack>
          {terms.map(t => (
            <Text key={t.term} display="block">
              <strong>{t.term}</strong>
              {t.note ? ` — ${t.note}` : ''}
            </Text>
          ))}
        </VStack>
      ))}
      {visibleWeak.length > 0 && (
        <VStack gap={1}>
          <Text weight="semibold" display="block">
            Từ yếu — nên thay
          </Text>
          {visibleWeak.map(w => (
            <Text key={w.word} display="block">
              <strong>{w.word}</strong> → {w.replace_with}
            </Text>
          ))}
        </VStack>
      )}
      {visibleGroups.length === 0 && visibleWeak.length === 0 && (
        <Text color="secondary" display="block">
          Không có thuật ngữ nào khớp “{query}”.
        </Text>
      )}
    </VStack>
  );
}
