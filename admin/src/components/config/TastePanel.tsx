'use client';

import {useState} from 'react';
import {useRouter} from 'next/navigation';
import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {ProgressBar} from '@astryxdesign/core/ProgressBar';
import {Text} from '@astryxdesign/core/Text';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import type {TasteEntry, TasteStatus} from '@/lib/core/tools';
import {errorOf, postJson} from '@/lib/ui';

/**
 * The brand's taste layer at brand level (round 9): status,
 * profile building, and IMPORT of finished articles. Imported
 * articles land as PENDING — a candidate state, never an
 * approval — and each one is verdicted individually below (the
 * standing rule: no bulk verdicts, nothing is ever marked on
 * the owner's behalf). The per-draft verdict panel on draft
 * pages is the same mechanism for drafts; this panel covers
 * articles that exist as texts/files, via file_ref verdicts.
 */

interface ArticleDraft {
  name: string;
  text: string;
}

interface ImportedFile {
  name: string;
  ref: string;
  /** Set when the article is identified by a draft id instead
   * of a file path (a draft-sourced taste entry). */
  draftId?: string;
}

function ArticleVerdictControls({
  brandId,
  file,
  onMarked,
}: {
  brandId: string;
  file: ImportedFile;
  onMarked: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [editedText, setEditedText] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const mark = async (verdict: 'approved_unchanged' | 'edited') => {
    setBusy(true);
    setError(null);
    try {
      const res = await postJson('/api/taste/verdict', {
        brandId,
        verdict,
        // A draft-sourced entry is identified by its draft id,
        // a file-sourced one by its file ref — the core reads
        // the article text from whichever identifies it.
        ...(file.draftId
          ? {draftId: file.draftId}
          : {fileRef: file.ref}),
        editedText: verdict === 'edited' ? editedText : '',
      });
      const err = errorOf(res);
      if (err) setError(err);
      else {
        setDone(
          verdict === 'approved_unchanged'
            ? 'Đã ghi: duyệt nguyên văn.'
            : 'Đã ghi: bản đã sửa — cả hai phiên bản được giữ.',
        );
        onMarked();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  if (done) {
    return (
      <Banner status="success" title={`${file.name}: ${done}`} />
    );
  }
  return (
    <VStack gap={2}>
      <Text weight="semibold" display="block">
        {file.name}
      </Text>
      {error && (
        <Banner status="error" title="Lỗi" description={error} />
      )}
      {!editing ? (
        <HStack gap={2}>
          <Button
            label="Duyệt nguyên văn"
            variant="primary"
            size="sm"
            isLoading={busy}
            isDisabled={busy}
            clickAction={() => void mark('approved_unchanged')}
          />
          <Button
            label="Tôi đã sửa bài này"
            variant="secondary"
            size="sm"
            isDisabled={busy}
            onClick={() => setEditing(true)}
          />
        </HStack>
      ) : (
        <VStack gap={2}>
          <TextArea
            label="Dán bản bạn đã sửa vào đây"
            value={editedText}
            rows={8}
            onChange={v => setEditedText(v)}
          />
          <HStack gap={2}>
            <Button
              label="Lưu verdict đã sửa"
              variant="primary"
              size="sm"
              isLoading={busy}
              isDisabled={busy || !editedText.trim()}
              clickAction={() => void mark('edited')}
            />
            <Button
              label="Hủy"
              variant="ghost"
              size="sm"
              isDisabled={busy}
              onClick={() => setEditing(false)}
            />
          </HStack>
        </VStack>
      )}
    </VStack>
  );
}

const ENTRY_VERDICT_BADGES: Record<
  string,
  {label: string; variant: 'warning' | 'success' | 'info' | 'error'}
> = {
  pending: {label: 'Chờ chấm', variant: 'warning'},
  approved_unchanged: {label: 'Duyệt nguyên văn', variant: 'success'},
  edited: {label: 'Đã sửa', variant: 'info'},
};

/**
 * One stored taste entry (round 10): the listing row for an
 * article imported in ANY session — the round-9 panel only
 * rendered controls for articles imported in the CURRENT
 * session, so pending entries from elsewhere were invisible.
 * A PENDING entry gets its own per-article verdict controls
 * (never bulk); a verdicted one shows its standing verdict.
 * Marking re-reads the article from its ref (draft id or file)
 * — entries whose source is neither keep display-only rows and
 * are verdicted from where their text lives.
 */
function TasteEntryRow({brandId, entry}: {brandId: string; entry: TasteEntry}) {
  const router = useRouter();
  if (entry.corrupt) {
    return (
      <HStack gap={2} vAlign="center">
        <Badge label="Mục hỏng" variant="error" />
        <Text type="supporting" color="secondary">
          Mục #{entry.index} trong kho gu không đọc được — core liệt kê
          để không mất dấu, không bỏ qua lặng lẽ.
        </Text>
      </HStack>
    );
  }
  const badge = ENTRY_VERDICT_BADGES[entry.verdict ?? ''] ?? {
    label: entry.verdict ?? '',
    variant: 'warning' as const,
  };
  const name =
    entry.source === 'file' && entry.ref
      ? (entry.ref.split('/').pop() ?? entry.ref)
      : (entry.ref ?? entry.id ?? '');
  const markable = entry.source === 'draft' || entry.source === 'file';
  return (
    <VStack gap={2}>
      <HStack gap={2} vAlign="center" wrap="wrap">
        <Text weight="semibold">{name}</Text>
        <Badge label={badge.label} variant={badge.variant} />
        {entry.word_count !== undefined && (
          <Text type="supporting" color="secondary">
            {entry.word_count.toLocaleString('vi-VN')} từ
          </Text>
        )}
        {entry.marked_at && (
          <Text type="supporting" color="secondary">
            chấm {new Date(entry.marked_at).toLocaleDateString('vi-VN')}
          </Text>
        )}
      </HStack>
      {entry.verdict === 'pending' &&
        (markable ? (
          <ArticleVerdictControls
            brandId={brandId}
            file={{
              name,
              ref: entry.ref ?? '',
              draftId: entry.source === 'draft' ? entry.ref : undefined,
            }}
            onMarked={() => router.refresh()}
          />
        ) : (
          <Text type="supporting" color="secondary" display="block">
            Bài này (nguồn: {entry.source}) được chấm verdict ở nơi
            chứa bản thảo của nó.
          </Text>
        ))}
    </VStack>
  );
}

export function TastePanel({
  brandId,
  taste,
  entries = [],
}: {
  brandId: string;
  taste: TasteStatus | null;
  entries?: TasteEntry[];
}) {
  const router = useRouter();
  const [articles, setArticles] = useState<ArticleDraft[]>([
    {name: '', text: ''},
  ]);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [importNote, setImportNote] = useState<string | null>(null);
  const [importedFiles, setImportedFiles] = useState<ImportedFile[]>([]);
  const [building, setBuilding] = useState(false);
  const [buildMessage, setBuildMessage] = useState<string | null>(null);
  const [buildError, setBuildError] = useState<string | null>(null);

  const verdicted =
    (taste?.counts.approved_unchanged ?? 0) + (taste?.counts.edited ?? 0);
  const hasProfile = Boolean(taste?.taste_profile);
  const canBuild = verdicted >= 3;

  const setArticle = (i: number, patch: Partial<ArticleDraft>) =>
    setArticles(list =>
      list.map((a, j) => (j === i ? {...a, ...patch} : a)),
    );

  const loadFile = (i: number, file: File) => {
    void file.text().then(text =>
      setArticle(i, {
        name: file.name.replace(/\.(md|markdown|txt)$/i, ''),
        text,
      }),
    );
  };

  const doImport = async () => {
    setImporting(true);
    setImportError(null);
    setImportNote(null);
    try {
      const res = await postJson('/api/taste/import', {
        brandId,
        articles: articles.filter(a => a.text.trim()),
      });
      const err = errorOf(res);
      if (err) {
        setImportError(err);
      } else {
        const result = res as unknown as {
          imported: number;
          total: number;
          files: ImportedFile[];
        };
        setImportedFiles(result.files ?? []);
        setImportNote(
          result.imported > 0
            ? `Đã nạp ${result.imported} bài mới (tổng ${result.total} bài trong lớp gu) — đang chờ verdict từng bài bên dưới.`
            : 'Không có bài mới — các bài này đã được nạp trước đó (nạp lại là no-op, verdict cũ giữ nguyên).',
        );
        setArticles([{name: '', text: ''}]);
        router.refresh();
      }
    } catch (e) {
      setImportError(e instanceof Error ? e.message : String(e));
    } finally {
      setImporting(false);
    }
  };

  const buildProfile = async () => {
    setBuildError(null);
    setBuildMessage(null);
    setBuilding(true);
    try {
      const result = await postJson('/api/taste/build-profile', {brandId});
      const err = errorOf(result);
      if (err) return setBuildError(err);
      const built = result as unknown as {id: string; built_from: number};
      setBuildMessage(
        `Đã dựng profile gu “${built.id}” từ ${built.built_from} bài có verdict.`,
      );
      router.refresh();
    } finally {
      setBuilding(false);
    }
  };

  return (
    <VStack gap={3}>
      <ProgressBar
        label="Bài đã có verdict (cần 3 để đúc kết profile gu)"
        value={Math.min(verdicted, 3)}
        max={3}
        hasValueLabel
        formatValueLabel={() =>
          hasProfile ? 'Đã có taste profile' : `${verdicted}/3 bài có verdict`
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
            Cần tối thiểu 3 bài có verdict (hiện có {verdicted}).
          </Text>
        )}
      </HStack>

      <Text weight="semibold" display="block">
        Nạp bài đã viết xong
      </Text>
      <Text type="supporting" color="secondary" display="block">
        Dán nội dung hoặc chọn file .md/.txt. Bài nạp vào ở trạng
        thái chờ chấm — chỉ khi bạn chấm verdict từng bài, bài mới
        được tính vào profile gu.
      </Text>
      {articles.map((article, i) => (
        <VStack key={i} gap={2}>
          <HStack gap={2} vAlign="center">
            <TextInput
              label={`Tên bài ${i + 1}`}
              value={article.name}
              onChange={v => setArticle(i, {name: v})}
              placeholder="vd: mam-ca-loc-chung-thit-trung"
            />
            <input
              type="file"
              accept=".md,.markdown,.txt"
              aria-label={`Chọn file bài ${i + 1}`}
              onChange={e => {
                const f = e.target.files?.[0];
                if (f) loadFile(i, f);
              }}
            />
            {articles.length > 1 && (
              <Button
                label="Bỏ bài này"
                variant="ghost"
                size="sm"
                onClick={() =>
                  setArticles(list => list.filter((_, j) => j !== i))
                }
              />
            )}
          </HStack>
          <TextArea
            label="Nội dung bài"
            value={article.text}
            rows={8}
            onChange={v => setArticle(i, {text: v})}
          />
        </VStack>
      ))}
      <HStack gap={2}>
        <Button
          label="Thêm bài nữa"
          variant="secondary"
          size="sm"
          onClick={() =>
            setArticles(list => [...list, {name: '', text: ''}])
          }
        />
        <Button
          label={importing ? 'Đang nạp…' : 'Nạp các bài trên'}
          variant="primary"
          size="sm"
          isLoading={importing}
          isDisabled={
            importing || !articles.some(a => a.text.trim())
          }
          clickAction={() => void doImport()}
        />
      </HStack>
      {importNote && (
        <Banner status="success" title={importNote} />
      )}
      {importError && (
        <Banner status="error" title="Lỗi" description={importError} />
      )}

      {importedFiles.length > 0 && (
        <VStack gap={3}>
          <Text weight="semibold" display="block">
            Chấm verdict cho bài vừa nạp — từng bài một
          </Text>
          {importedFiles.map(f => (
            <ArticleVerdictControls
              key={f.ref}
              brandId={brandId}
              file={f}
              onMarked={() => router.refresh()}
            />
          ))}
        </VStack>
      )}

      {entries.filter(e => !importedFiles.some(f => f.ref === e.ref))
        .length > 0 && (
        <VStack gap={3}>
          <Text weight="semibold" display="block">
            Tất cả bài trong lớp gu
          </Text>
          <Text type="supporting" color="secondary" display="block">
            Mọi bài đã nạp — kể cả từ phiên khác hay từ đồng bộ
            WordPress. Bài chờ chấm có nút verdict riêng từng bài;
            không có chấm hàng loạt.
          </Text>
          {entries
            .filter(e => !importedFiles.some(f => f.ref === e.ref))
            .map((entry, i) => (
              <TasteEntryRow
                key={entry.id ?? entry.ref ?? `corrupt-${entry.index ?? i}`}
                brandId={brandId}
                entry={entry}
              />
            ))}
        </VStack>
      )}
    </VStack>
  );
}
