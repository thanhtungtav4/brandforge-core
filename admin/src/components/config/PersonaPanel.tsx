import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {EmptyState} from '@astryxdesign/core/EmptyState';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Heading, Text} from '@astryxdesign/core/Text';
import type {PersonaCard} from '@/lib/core/tools';
import {PersonaEditor} from './PersonaEditor';
import {BrandPersonaDefault} from './BrandPersonaDefault';

/**
 * Persona card. The core resolves the persona PER BRAND
 * (round 9): get_persona(brand_id) applies the same resolution
 * the writer/gate path uses and stamps persona_source — 'brand'
 * when the brand's own drafts name this persona,
 * 'server_default' when the brand names none and the server
 * default (Linh) is what its drafts would write as. The panel
 * shows that provenance honestly. Editing lives in PersonaEditor
 * below the card (CRUD-completion round): save_persona keys the
 * card by NAME, so the editor states plainly that a save under
 * the same name updates the shared card, a new name creates one.
 */
export function PersonaPanel({
  brandId,
  persona,
  error,
  canSetDefault,
}: {
  brandId: string;
  persona: PersonaCard | null;
  error: string | null;
  canSetDefault: boolean;
}) {
  const assignment = canSetDefault && <BrandPersonaDefault
    brandId={brandId}
    current={persona?.default_persona_id}
    suggested={persona?.persona_source === 'brand' ? persona.data?.name : undefined}
  />;
  if (error || !persona?.data) {
    return (
      <VStack gap={3}>
        <EmptyState title="Không đọc được persona" description={error ?? 'Core không trả về persona.'} />
        {assignment}
      </VStack>
    );
  }
  const d = persona.data;
  const ext = d.extensions ?? {};
  const ownBrand = persona.persona_source === 'brand';
  const serverDefault = persona.persona_source === 'server_default';

  return (
    <VStack gap={3}>
      {serverDefault && (
        <Banner
          status="warning"
          title="Brand chưa có persona riêng"
          description={
            'Các bản nháp của brand này không chỉ định persona, nên ' +
            'persona mặc định của server (thẻ dưới đây) là persona ' +
            'được dùng khi viết cho brand.'
          }
        />
      )}
      <HStack gap={2}>
        <Heading level={3}>{d.name ?? 'Persona'}</Heading>
        {d.character_version && (
          <Badge label={`v${d.character_version}`} variant="neutral" />
        )}
        {ext.role && <Badge label={ext.role} variant="neutral" />}
        {ownBrand && <Badge label={persona.default_persona_id ? 'Mặc định của brand' : 'Theo các bài trước'} variant="success" />}
        {serverDefault && (
          <Badge label="Mặc định của server" variant="warning" />
        )}
      </HStack>
      {d.description && <Text display="block">{d.description}</Text>}
      {d.personality && (
        <Text display="block">
          <strong>Tính cách:</strong> {d.personality}
        </Text>
      )}
      {d.scenario && (
        <Text display="block">
          <strong>Bối cảnh:</strong> {d.scenario}
        </Text>
      )}
      <Text color="secondary" display="block">
        Xưng hô: {ext.point_of_view ?? '—'} · Gọi người đọc:{' '}
        {ext.reader_address ?? '—'} · Ngôn ngữ: {ext.language ?? '—'}
      </Text>
      {d.system_prompt && (
        <Text color="secondary" display="block">
          <strong>Chỉ dẫn hệ thống:</strong> {d.system_prompt}
        </Text>
      )}
      {d.post_history_instructions && (
        <Text color="secondary" display="block">
          <strong>Nhắc trước khi viết:</strong>{' '}
          {d.post_history_instructions}
        </Text>
      )}
      {d.tags && d.tags.length > 0 && (
        <HStack gap={1}>
          {d.tags.map(t => (
            <Badge key={t} label={t} variant="neutral" />
          ))}
        </HStack>
      )}
      <PersonaEditor persona={persona} />
      {assignment}
    </VStack>
  );
}
