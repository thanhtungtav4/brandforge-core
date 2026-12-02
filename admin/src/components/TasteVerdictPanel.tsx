'use client';

import {useState} from 'react';
import {useRouter} from 'next/navigation';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {ProgressBar} from '@astryxdesign/core/ProgressBar';
import {Text} from '@astryxdesign/core/Text';
import {TextArea} from '@astryxdesign/core/TextArea';
import type {TasteStatus} from '@/lib/core/tools';
import {errorOf, postJson} from '@/lib/ui';

/**
 * The owner's verdict on this article — the learning loop's only
 * input. Visual first: a progress bar shows how close the brand is
 * to a taste profile (needs 3 verdicted articles); the two verdict
 * actions sit right under it. Nothing is ever marked on the
 * owner's behalf.
 */
export function TasteVerdictPanel({
  brandId,
  draftId,
  taste,
}: {
  brandId: string;
  draftId: string;
  taste: TasteStatus | null;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [editedText, setEditedText] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState<
    'approved_unchanged' | 'edited' | null
  >(null);
  const [building, setBuilding] = useState(false);
  const [buildMessage, setBuildMessage] = useState<string | null>(null);
  const [buildError, setBuildError] = useState<string | null>(null);

  const verdicted =
    (taste?.counts.approved_unchanged ?? 0) + (taste?.counts.edited ?? 0);
  const hasProfile = Boolean(taste?.taste_profile);
  const canBuild = verdicted >= 3;

  const buildProfile = async () => {
    setBuildError(null);
    setBuildMessage(null);
    setBuilding(true);
    try {
      const result = await postJson('/api/taste/build-profile', {brandId});
      const err = errorOf(result);
      if (err) return setBuildError(err);
      const built = result as unknown as {
        id: string;
        built_from: number;
      };
      setBuildMessage(
        `Đã dựng profile gu “${built.id}” từ ${built.built_from} bài có verdict.`,
      );
      router.refresh();
    } finally {
      setBuilding(false);
    }
  };

  const mark = async (verdict: 'approved_unchanged' | 'edited') => {
    setError(null);
    setMessage(null);
    setSaving(verdict);
    try {
      const result = await postJson('/api/taste/verdict', {
        brandId,
        verdict,
        draftId,
        editedText: verdict === 'edited' ? editedText : '',
      });
      const err = errorOf(result);
      if (err) return setError(err);
      setEditing(false);
      setMessage(
        verdict === 'approved_unchanged'
          ? 'Đã ghi: duyệt nguyên văn.'
          : 'Đã ghi: bản đã sửa — cả hai phiên bản được giữ để hệ thống học.',
      );
      router.refresh();
    } finally {
      setSaving(null);
    }
  };

  return (
    <VStack gap={2}>
      <ProgressBar
        label="Bài đã có verdict (cần 3 để đúc kết profile gu)"
        value={Math.min(verdicted, 3)}
        max={3}
        hasValueLabel
        formatValueLabel={() =>
          hasProfile
            ? 'Đã có taste profile'
            : `${verdicted}/3 bài có verdict`
        }
        variant={hasProfile ? 'success' : 'accent'}
      />
      <Text type="supporting" color="secondary" display="block">
        Chờ chấm: {taste?.counts.pending ?? 0} · Duyệt nguyên văn:{' '}
        {taste?.counts.approved_unchanged ?? 0} · Đã sửa:{' '}
        {taste?.counts.edited ?? 0}
      </Text>
      {buildMessage && <Banner status="success" title={buildMessage} />}
      {buildError && (
        <Banner status="error" title="Lỗi" description={buildError} />
      )}
      <HStack gap={2} vAlign="center">
        <Button
          label={
            building
              ? 'Đang dựng…'
              : hasProfile
                ? 'Cập nhật profile gu'
                : 'Dựng profile gu'
          }
          variant="secondary"
          size="sm"
          isLoading={building}
          isDisabled={!canBuild}
          clickAction={buildProfile}
        />
        {!canBuild && (
          <Text type="supporting" color="secondary">
            Cần tối thiểu 3 bài có verdict mới dựng được profile gu
            (hiện có {verdicted}).
          </Text>
        )}
      </HStack>
      {message && <Banner status="success" title={message} />}
      {error && <Banner status="error" title="Lỗi" description={error} />}
      {!editing ? (
        <HStack gap={2}>
          <Button
            label={
              saving === 'approved_unchanged'
                ? 'Đang ghi…'
                : 'Duyệt nguyên văn'
            }
            variant="primary"
            size="sm"
            isLoading={saving === 'approved_unchanged'}
            isDisabled={saving !== null && saving !== 'approved_unchanged'}
            clickAction={() => mark('approved_unchanged')}
          />
          <Button
            label="Tôi đã sửa bài này"
            variant="secondary"
            size="sm"
            isDisabled={saving !== null}
            onClick={() => setEditing(true)}
          />
        </HStack>
      ) : (
        <VStack gap={2}>
          <TextArea
            label="Dán bản bạn đã sửa vào đây"
            description="Bản gốc và bản sửa đều được giữ — chỗ bạn sửa là tín hiệu học có giá trị nhất."
            value={editedText}
            rows={10}
            onChange={v => setEditedText(v)}
          />
          <HStack gap={2}>
            <Button
              label={saving === 'edited' ? 'Đang ghi…' : 'Lưu verdict đã sửa'}
              variant="primary"
              size="sm"
              isLoading={saving === 'edited'}
              isDisabled={!editedText.trim() || (saving !== null && saving !== 'edited')}
              clickAction={() => mark('edited')}
            />
            <Button
              label="Hủy"
              variant="ghost"
              size="sm"
              isDisabled={saving !== null}
              onClick={() => setEditing(false)}
            />
          </HStack>
        </VStack>
      )}
    </VStack>
  );
}
