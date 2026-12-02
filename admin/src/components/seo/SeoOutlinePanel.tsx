'use client';

import {useState} from 'react';
import {useRouter} from 'next/navigation';
import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Divider} from '@astryxdesign/core/Divider';
import {Heading, Text} from '@astryxdesign/core/Text';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {TextArea} from '@astryxdesign/core/TextArea';
import type {SeoProfile} from '@/lib/core/tools';
import {
  SEO_OUTLINE_STATUS_LABELS,
  SEO_OUTLINE_STATUS_VARIANTS,
  formatDateTime,
} from '@/lib/labels';
import {errorOf, postJson} from '@/lib/ui';

const PROPOSABLE_STATES = ['outline_review', 'writing', 'reviewing'];

/** Versioned outlines. The draft stays the writing artefact — a
 * proposal goes through the core's make_outline into the draft,
 * and the profile keeps every version readable: proposed /
 * approved / superseded / invalidated. Approval is the user's
 * act, one version at a time. */
export function SeoOutlinePanel({
  draftId,
  profile,
}: {
  draftId: string;
  profile: SeoProfile;
}) {
  const router = useRouter();
  const [sectionsText, setSectionsText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const canPropose = PROPOSABLE_STATES.includes(profile.state);
  const versions = [...profile.outlines].sort(
    (a, b) => b.version - a.version,
  );

  const propose = async () => {
    setError(null);
    setBusy('propose');
    try {
      const sections = sectionsText
        .split('\n')
        .map(line => line.trim())
        .filter(Boolean)
        .map(line => {
          const [heading, intent, words] = line
            .split('|')
            .map(p => p.trim());
          const target = words ? Number(words) : NaN;
          return {
            heading,
            ...(intent ? {intent} : {}),
            ...(Number.isFinite(target) && target > 0
              ? {target_words: target}
              : {}),
          };
        });
      const res = await postJson('/api/seo/outline', {draftId, sections});
      const err = errorOf(res);
      if (err) return setError(err);
      setSectionsText('');
      router.refresh();
    } finally {
      setBusy(null);
    }
  };

  const approve = async (version: number) => {
    setError(null);
    setBusy(`approve-${version}`);
    try {
      const res = await postJson('/api/seo/outline/approve', {
        draftId,
        version,
      });
      const err = errorOf(res);
      if (err) return setError(err);
      router.refresh();
    } finally {
      setBusy(null);
    }
  };

  return (
    <VStack gap={3}>
      <Heading level={3}>Outline theo phiên bản</Heading>
      <Text type="supporting" color="secondary" display="block">
        Duyệt outline là xác nhận dàn ý gắn với nội dung HIỆN TẠI của
        bài: viết xong hãy duyệt (hoặc duyệt lại một phiên bản mới)
        để bản sẽ xuất đúng là bản đã duyệt.
      </Text>
      {versions.length === 0 ? (
        <Text color="secondary" display="block">
          Chưa có phiên bản outline nào.
        </Text>
      ) : (
        <VStack gap={3}>
          {versions.map((version, vi) => (
            <VStack key={version.version} gap={2}>
              {vi > 0 && <Divider />}
              <HStack gap={2} vAlign="center" wrap="wrap">
                <Text weight="semibold">Phiên bản {version.version}</Text>
                <Badge
                  label={
                    SEO_OUTLINE_STATUS_LABELS[version.status] ??
                    version.status
                  }
                  variant={
                    SEO_OUTLINE_STATUS_VARIANTS[version.status] ??
                    'neutral'
                  }
                />
                <Text type="supporting" color="secondary">
                  Đề xuất {formatDateTime(version.proposed_at)}
                  {version.approved_at &&
                    ` · duyệt ${formatDateTime(version.approved_at)}`}
                </Text>
              </HStack>
              <VStack gap={1}>
                {version.sections.map((section, i) => (
                  <Text
                    key={section.id ?? i}
                    display="block"
                    color={
                      version.status === 'approved' ? undefined : 'secondary'
                    }>
                    {i + 1}. {section.heading}
                    {section.intent && (
                      <Text type="supporting" color="secondary">
                        {' '}
                        — {section.intent}
                      </Text>
                    )}
                    {typeof section.target_words === 'number' && (
                      <Text type="supporting" color="secondary">
                        {' '}
                        · ~{section.target_words} từ
                      </Text>
                    )}
                  </Text>
                ))}
              </VStack>
              {version.status === 'invalidated' &&
                version.invalidation_reason && (
                  <Text type="supporting" color="secondary" display="block">
                    Mất hiệu lực khi mở lại phân tích:{' '}
                    {version.invalidation_reason}
                  </Text>
                )}
              {version.status === 'proposed' && canPropose && (
                <HStack gap={2}>
                  <Button
                    label={
                      busy === `approve-${version.version}`
                        ? 'Đang duyệt…'
                        : `Duyệt phiên bản ${version.version}`}
                    variant="primary"
                    size="sm"
                    isLoading={busy === `approve-${version.version}`}
                    clickAction={() => approve(version.version)}
                  />
                </HStack>
              )}
            </VStack>
          ))}
        </VStack>
      )}
      {error && <Banner status="error" title="Lỗi" description={error} />}
      {canPropose && (
        <VStack gap={2}>
          <Divider />
          <Text weight="semibold" display="block">
            Đề xuất outline mới
          </Text>
          <TextArea
            label="Mỗi dòng một mục: Tiêu đề | ý định | số từ mục tiêu"
            description="Đề xuất chỉ qua được khi hướng đã duyệt và nguồn đã đủ (hoặc đã ghi ngoại lệ thiếu nguồn) — core kiểm tra và báo rõ nếu chưa đạt."
            value={sectionsText}
            rows={6}
            onChange={v => setSectionsText(v)}
          />
          <HStack gap={2}>
            <Button
              label={busy === 'propose' ? 'Đang gửi…' : 'Gửi đề xuất outline'}
              variant="primary"
              size="sm"
              isLoading={busy === 'propose'}
              isDisabled={!sectionsText.trim()}
              clickAction={propose}
            />
          </HStack>
        </VStack>
      )}
    </VStack>
  );
}
