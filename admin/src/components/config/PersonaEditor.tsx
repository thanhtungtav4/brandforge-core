'use client';

import {useState} from 'react';
import {useRouter} from 'next/navigation';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Text} from '@astryxdesign/core/Text';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import type {PersonaCard} from '@/lib/core/tools';
import {errorOf, postJson} from '@/lib/ui';

function lines(list?: string[]): string {
  return (list ?? []).join('\n');
}

function parseLines(text: string): string[] {
  return text
    .split('\n')
    .map(s => s.trim())
    .filter(Boolean);
}

/**
 * Persona editor (CRUD-completion round): the config page's
 * persona card used to be read-only because the core had no
 * persona write path; save_persona now validates the card
 * through the loader rules (Character Card V2) before writing.
 * The form covers the card's structured fields; keys the form
 * does not know are carried through untouched. Saving under the
 * SAME name updates that persona's file in place; saving under
 * a NEW name creates a new persona — the result says which.
 * Core validation errors surface verbatim.
 */
export function PersonaEditor({persona}: {persona: PersonaCard}) {
  const router = useRouter();
  const d = persona.data ?? {};
  const ext = d.extensions ?? {};
  const [open, setOpen] = useState(false);
  const [name, setName] = useState(d.name ?? '');
  const [description, setDescription] = useState(d.description ?? '');
  const [personality, setPersonality] = useState(d.personality ?? '');
  const [scenario, setScenario] = useState(d.scenario ?? '');
  const [systemPrompt, setSystemPrompt] = useState(d.system_prompt ?? '');
  const [postHistory, setPostHistory] = useState(
    d.post_history_instructions ?? '',
  );
  const [firstMes, setFirstMes] = useState(d.first_mes ?? '');
  const [mesExample, setMesExample] = useState(
    typeof d.mes_example === 'string' ? d.mes_example : '',
  );
  const [version, setVersion] = useState(d.character_version ?? '');
  const [creatorNotes, setCreatorNotes] = useState(d.creator_notes ?? '');
  const [greetings, setGreetings] = useState(
    lines(
      Array.isArray(d.alternate_greetings)
        ? (d.alternate_greetings as string[])
        : undefined,
    ),
  );
  const [tags, setTags] = useState(lines(d.tags));
  const [pov, setPov] = useState(ext.point_of_view ?? '');
  const [readerAddress, setReaderAddress] = useState(
    ext.reader_address ?? '',
  );
  const [language, setLanguage] = useState(ext.language ?? '');
  const [role, setRole] = useState(ext.role ?? '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  if (!open) {
    return (
      <VStack gap={2}>
        {notice && (
          <Banner status="success" title="Xong" description={notice} />
        )}
        <HStack gap={2}>
          <Button
            label="Sửa persona"
            variant="secondary"
            size="sm"
            onClick={() => setOpen(true)}
          />
        </HStack>
        <Text type="supporting" color="secondary" display="block">
          Persona được khóa theo TÊN thẻ: lưu cùng tên là cập nhật
          thẻ hiện tại (mọi brand dùng persona này đều thấy bản
          mới); lưu với tên mới là tạo persona mới.
        </Text>
      </VStack>
    );
  }

  const save = async () => {
    setError(null);
    setNotice(null);
    setBusy(true);
    try {
      const data: Record<string, unknown> = {...d};
      const setOrDrop = (key: string, value: string) => {
        if (value.trim()) data[key] = value;
        else delete data[key];
      };
      data.name = name.trim();
      setOrDrop('description', description);
      setOrDrop('personality', personality);
      setOrDrop('scenario', scenario);
      setOrDrop('system_prompt', systemPrompt);
      setOrDrop('post_history_instructions', postHistory);
      setOrDrop('first_mes', firstMes);
      setOrDrop('mes_example', mesExample);
      setOrDrop('character_version', version);
      setOrDrop('creator_notes', creatorNotes);
      const greetingList = parseLines(greetings);
      if (greetingList.length > 0) data.alternate_greetings = greetingList;
      else delete data.alternate_greetings;
      const tagList = parseLines(tags);
      if (tagList.length > 0) data.tags = tagList;
      else delete data.tags;
      const extensions: Record<string, unknown> = {...ext};
      const setExt = (key: string, value: string) => {
        if (value.trim()) extensions[key] = value;
        else delete extensions[key];
      };
      setExt('point_of_view', pov);
      setExt('reader_address', readerAddress);
      setExt('language', language);
      setExt('role', role);
      data.extensions = extensions;
      const card: Record<string, unknown> = {...persona, data};
      const result = await postJson('/api/persona/save', {persona: card});
      const err = errorOf(result);
      if (err) return setError(err);
      const saved = result as unknown as {
        persona_id: string;
        created: boolean;
      };
      setNotice(
        saved.created
          ? `Đã tạo persona mới “${saved.persona_id}”.`
          : `Đã cập nhật persona “${saved.persona_id}”.`,
      );
      setOpen(false);
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  return (
    <VStack gap={3}>
      <Text weight="semibold" display="block">
        Sửa persona — thẻ Character Card V2
      </Text>
      {error && <Banner status="error" title="Core báo lỗi" description={error} />}
      <TextInput
        label="Tên persona (bắt buộc — khóa của thẻ)"
        value={name}
        onChange={v => setName(v)}
      />
      <TextArea
        label="Mô tả"
        value={description}
        rows={3}
        onChange={v => setDescription(v)}
      />
      <TextArea
        label="Tính cách"
        value={personality}
        rows={3}
        onChange={v => setPersonality(v)}
      />
      <TextArea
        label="Bối cảnh"
        value={scenario}
        rows={2}
        onChange={v => setScenario(v)}
      />
      <TextArea
        label="Chỉ dẫn hệ thống (system prompt)"
        value={systemPrompt}
        rows={3}
        onChange={v => setSystemPrompt(v)}
      />
      <TextArea
        label="Nhắc trước khi viết (post-history instructions)"
        value={postHistory}
        rows={2}
        onChange={v => setPostHistory(v)}
      />
      <TextArea
        label="Lời chào đầu tiên (first message)"
        value={firstMes}
        rows={2}
        onChange={v => setFirstMes(v)}
      />
      <TextArea
        label="Ví dụ hội thoại (message example)"
        value={mesExample}
        rows={3}
        onChange={v => setMesExample(v)}
      />
      <HStack gap={2} wrap="wrap">
        <TextInput
          label="Phiên bản thẻ"
          value={version}
          onChange={v => setVersion(v)}
        />
        <TextInput
          label="Vai trò (extensions.role)"
          value={role}
          onChange={v => setRole(v)}
        />
        <TextInput
          label="Ngôi xưng (extensions.point_of_view)"
          value={pov}
          onChange={v => setPov(v)}
        />
        <TextInput
          label="Cách gọi người đọc (extensions.reader_address)"
          value={readerAddress}
          onChange={v => setReaderAddress(v)}
        />
        <TextInput
          label="Ngôn ngữ (extensions.language)"
          value={language}
          onChange={v => setLanguage(v)}
        />
      </HStack>
      <TextArea
        label="Lời chào thay thế (mỗi dòng một lời chào)"
        value={greetings}
        rows={2}
        onChange={v => setGreetings(v)}
      />
      <TextArea
        label="Thẻ tag (mỗi dòng một tag)"
        value={tags}
        rows={2}
        onChange={v => setTags(v)}
      />
      <TextArea
        label="Ghi chú người tạo"
        value={creatorNotes}
        rows={2}
        onChange={v => setCreatorNotes(v)}
      />
      <HStack gap={2}>
        <Button
          label={busy ? 'Đang lưu…' : 'Lưu persona'}
          variant="primary"
          size="sm"
          isLoading={busy}
          isDisabled={!name.trim()}
          onClick={() => void save()}
        />
        <Button
          label="Hủy"
          variant="secondary"
          size="sm"
          onClick={() => setOpen(false)}
        />
      </HStack>
    </VStack>
  );
}
