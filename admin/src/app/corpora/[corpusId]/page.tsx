import {Badge} from '@astryxdesign/core/Badge';
import {Card} from '@astryxdesign/core/Card';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {Heading, Text} from '@astryxdesign/core/Text';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Link} from '@astryxdesign/core/Link';
import {LabeledBar} from '@/components/LabeledBar';
import {UnregisterCorpusButton} from '@/components/UnregisterCorpusButton';
import {
  getCorpusById,
  getStyleProfileById,
  isCoreError,
  type StyleProfile,
} from '@/lib/core/tools';

export const dynamic = 'force-dynamic';

/**
 * Corpus detail (round 9): the registry record itself (via
 * get_corpus) plus the headline numbers of the style profile
 * the corpus feeds. Registration and per-brand choice stay on
 * the /corpora list page. Unregistering (CRUD-completion
 * round) is offered here too — the core guards it (refused
 * while a brand still chooses this corpus) and never deletes
 * the linked style profile.
 */
export default async function CorpusDetailPage({
  params,
}: {
  params: Promise<{corpusId: string}>;
}) {
  const {corpusId} = await params;
  const corpusRes = await getCorpusById(corpusId);
  if (!corpusRes || isCoreError(corpusRes)) {
    return (
      <EmptyState
        title="Không mở được kho"
        description={
          corpusRes && isCoreError(corpusRes)
            ? corpusRes.error
            : 'Core không trả về kho này.'
        }
      />
    );
  }
  const corpus = corpusRes;
  const profileRes = await getStyleProfileById(corpus.profile_id);
  const profile: StyleProfile | null =
    profileRes && !isCoreError(profileRes) ? profileRes : null;
  const fp = profile?.fingerprint ?? {};
  const created = profile?.created_from ?? {};

  const headline: Array<{label: string; value: number; max: number}> = [
    {
      label: 'Độ dài câu — trung vị (từ)',
      value: fp.sentence_len?.median ?? 0,
      max: 40,
    },
    {
      label: 'Độ dài đoạn — trung vị (từ)',
      value: fp.paragraph_len_median ?? 0,
      max: 120,
    },
    {
      label: 'Đa dạng từ vựng (TTR)',
      value: Math.round((fp.type_token_ratio ?? 0) * 100),
      max: 100,
    },
    {
      label: 'Tỉ lệ ngôi thứ nhất (%)',
      value: Math.round((fp.first_person_rate ?? 0) * 100),
      max: 100,
    },
  ];

  return (
    <VStack gap={4}>
      <VStack gap={2}>
        <Text display="block">
          <Link href="/corpora">← Tất cả kho văn phong</Link>
        </Text>
        <HStack gap={2} vAlign="center" wrap="wrap">
          <Heading level={1}>{corpus.title || corpus.id}</Heading>
          <Badge label={`v${corpus.version}`} variant="info" />
          <Badge label={corpus.kind} variant="neutral" />
          <Badge
            label={corpus.status}
            variant={corpus.status === 'active' ? 'success' : 'neutral'}
          />
        </HStack>
        <Text color="secondary" display="block">
          {corpus.id} · Đăng ký {corpus.registered_at} · Profile:{' '}
          {corpus.profile_id}
        </Text>
        <UnregisterCorpusButton
          corpusId={corpus.id}
          title={corpus.title || corpus.id}
          redirectTo="/corpora"
        />
      </VStack>

      <Card padding={4}>
        <VStack gap={3}>
          <Heading level={2}>Hồ sơ đăng ký</Heading>
          <Text display="block">
            <strong>Căn cứ hợp lệ:</strong> {corpus.legitimacy_basis}
          </Text>
          <LabeledBar
            label="Số từ trong kho"
            value={corpus.word_count}
            max={Math.max(corpus.word_count, 1)}
            valueText={`${corpus.word_count.toLocaleString('vi-VN')} từ`}
          />
          <Text color="secondary" display="block">
            Số mẫu đăng ký: {corpus.sample_count} · Số mẫu đo được
            trong profile: {created.sample_count ?? '—'} · Tổng số
            từ đo được: {created.total_words?.toLocaleString('vi-VN') ?? '—'}
          </Text>
        </VStack>
      </Card>

      <Card padding={4}>
        <VStack gap={3}>
          <Heading level={2}>Dấu vân văn phong của kho</Heading>
          {profile ? (
            <>
              {profile.fingerprint_stale && (
                <Text color="secondary" display="block">
                  Dấu vân được tính bằng thuật toán v
                  {profile.fingerprint_stale.from_version} — core
                  hiện ở v{profile.fingerprint_stale.to_version};
                  nên dựng lại từ mẫu để chấm chính xác.
                </Text>
              )}
              {headline.map(h => (
                <LabeledBar
                  key={h.label}
                  label={h.label}
                  value={h.value}
                  max={h.max}
                  valueText={String(h.value)}
                />
              ))}
              <Text color="secondary" display="block">
                Câu ngắn (&lt;8 từ):{' '}
                {fp.short_sentence_share != null
                  ? `${Math.round(fp.short_sentence_share * 100)}%`
                  : '—'}{' '}
                · Câu dài (&gt;25 từ):{' '}
                {fp.long_sentence_share != null
                  ? `${Math.round(fp.long_sentence_share * 100)}%`
                  : '—'}{' '}
                · Mật độ số liệu:{' '}
                {fp.number_density != null
                  ? fp.number_density.toFixed(2)
                  : '—'}
              </Text>
              {(profile.qualitative?.tone_traits ?? []).length > 0 && (
                <Text display="block">
                  Đặc điểm giọng:{' '}
                  {(profile.qualitative?.tone_traits ?? [])
                    .map(t =>
                      typeof t === 'string'
                        ? t
                        : JSON.stringify(t),
                    )
                    .join(' · ')}
                </Text>
              )}
              {(profile.consistency_warnings ?? []).length > 0 && (
                <Text color="secondary" display="block">
                  Cảnh báo nhất quán:{' '}
                  {(profile.consistency_warnings ?? []).join(' · ')}
                </Text>
              )}
            </>
          ) : (
            <EmptyState
              title="Không đọc được style profile của kho"
              description={
                profileRes && isCoreError(profileRes)
                  ? profileRes.error
                  : 'Core không trả về profile.'
              }
            />
          )}
        </VStack>
      </Card>
    </VStack>
  );
}
