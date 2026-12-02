'use client';

import {useState} from 'react';
import {useRouter} from 'next/navigation';
import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {Card} from '@astryxdesign/core/Card';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Switch} from '@astryxdesign/core/Switch';
import {Text} from '@astryxdesign/core/Text';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import {Thumbnail} from '@astryxdesign/core/Thumbnail';
import type {LibraryImage} from '@/lib/core/tools';
import {errorOf, postJson} from '@/lib/ui';
import {ConfirmDeleteButton} from '@/components/ConfirmDeleteButton';

/** Split a pasted phrase list (commas or newlines) into phrases. */
function phrases(text: string): string[] {
  return text
    .split(/[,\n]/)
    .map(s => s.trim())
    .filter(s => s.length > 0);
}

const SOURCE_LABELS: Record<string, string> = {
  client: 'Ảnh khách',
  ai: 'Ảnh AI',
};

/**
 * One library entry: thumbnail (placeholder when the ref cannot be
 * displayed — never a crash), description, human tags, provenance,
 * dimensions, and the AI-tag state. Entries without ai_tags say so
 * plainly; the paste form below is the hand-off for tags produced
 * OUTSIDE the admin by Ember / the host model — the side that can
 * actually see the image. The admin never pretends to tag by
 * itself. Removal (CRUD-completion round) goes through the core's
 * remove_library_image behind a confirm dialog: the record is
 * dropped, and a file under the core's own image dirs is MOVED
 * into a _removed/ folder — recoverable, never unlinked.
 */
export function LibraryImageCard({
  brandId,
  image,
  thumbSrc,
  missingFile,
}: {
  brandId: string;
  image: LibraryImage;
  thumbSrc: string | null;
  missingFile: boolean;
}) {
  const router = useRouter();
  const [formOpen, setFormOpen] = useState(false);
  const [subjects, setSubjects] = useState('');
  const [objects, setObjects] = useState('');
  const [scene, setScene] = useState('');
  const [colours, setColours] = useState('');
  const [textInImage, setTextInImage] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const ai = image.ai_tags;
  const provenance = image.tags.filter(t => t.startsWith('generated-'));

  const submitTags = async () => {
    setError(null);
    setSaved(false);
    setSaving(true);
    try {
      const result = await postJson('/api/images/library/tag', {
        brandId,
        ref: image.ref,
        aiTags: {
          subjects: phrases(subjects),
          objects: phrases(objects),
          scene: scene.trim(),
          colours: phrases(colours),
          text_in_image: textInImage,
        },
      });
      const err = errorOf(result);
      if (err) return setError(err);
      setSaved(true);
      setFormOpen(false);
      router.refresh();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card padding={3}>
      <VStack gap={2}>
        <HStack gap={3} vAlign="start">
          <Thumbnail
            src={thumbSrc ?? undefined}
            alt={image.description}
            label={image.ref}
          />
          <VStack gap={1}>
            <HStack gap={2} wrap="wrap" vAlign="center">
              <Badge
                label={SOURCE_LABELS[image.source] ?? image.source}
                variant={image.source === 'client' ? 'success' : 'info'}
              />
              {provenance.map(p => (
                <Badge key={p} label={p} variant="neutral" />
              ))}
              {ai ? (
                <Badge label="Đã gắn tag AI" variant="success" />
              ) : (
                <Badge label="Chưa gắn tag AI" variant="warning" />
              )}
            </HStack>
            <Text type="supporting" color="secondary" display="block">
              {image.dimensions
                ? `${image.dimensions.width}×${image.dimensions.height}px`
                : 'Chưa rõ kích thước'}
              {image.added_at &&
                ` · thêm ${new Date(image.added_at).toLocaleDateString('vi-VN')}`}
            </Text>
          </VStack>
        </HStack>

        <Text display="block">{image.description}</Text>
        <Text type="supporting" color="secondary" display="block">
          {image.ref}
        </Text>
        {missingFile && (
          <Text type="supporting" color="secondary" display="block">
            File không còn trên đĩa — entry vẫn giữ nguyên trong thư
            viện.
          </Text>
        )}

        {image.tags.length > 0 && (
          <HStack gap={1} wrap="wrap">
            {image.tags.map(t => (
              <Badge key={t} label={t} variant="neutral" />
            ))}
          </HStack>
        )}

        {ai ? (
          <VStack gap={1}>
            {ai.subjects.length > 0 && (
              <Text type="supporting" display="block">
                Chủ thể: {ai.subjects.join(' · ')}
              </Text>
            )}
            {ai.objects.length > 0 && (
              <Text type="supporting" display="block">
                Vật thể: {ai.objects.join(' · ')}
              </Text>
            )}
            {ai.scene && (
              <Text type="supporting" display="block">
                Bối cảnh: {ai.scene}
              </Text>
            )}
            {ai.colours.length > 0 && (
              <Text type="supporting" display="block">
                Màu: {ai.colours.join(' · ')}
              </Text>
            )}
            <Text type="supporting" color="secondary" display="block">
              {ai.text_in_image ? 'Có chữ trong ảnh' : 'Không có chữ'}{' '}
              · gắn bởi {ai.tagged_by ?? 'host'}
              {ai.tagged_at &&
                ` · ${new Date(ai.tagged_at).toLocaleString('vi-VN')}`}
              {ai.tag_count !== undefined && ` · lần ${ai.tag_count}`}
            </Text>
          </VStack>
        ) : (
          <Text type="supporting" color="secondary" display="block">
            Chưa gắn tag AI — ảnh vẫn tìm được bằng mô tả và tag người
            gắn, nhưng lớp truy xuất bằng tag AI chưa có gì để đọc.
          </Text>
        )}

        {saved && (
          <Banner status="success" title="Đã lưu tag AI vào entry này" />
        )}
        {error && <Banner status="error" title="Lỗi" description={error} />}

        <HStack gap={2}>
          <Button
            label={ai ? 'Dán lại tag AI' : 'Dán tag AI'}
            variant="secondary"
            size="sm"
            clickAction={() => setFormOpen(open => !open)}
          />
        </HStack>
        <ConfirmDeleteButton
          label="Gỡ khỏi thư viện"
          title="Gỡ ảnh khỏi thư viện?"
          description={
            `Bỏ bản ghi “${image.description}” khỏi thư viện của brand. ` +
            'Nếu file nằm trong thư mục ảnh của core (thư viện hoặc hộp thư đến), ' +
            'file được CHUYỂN vào thư mục _removed/ — khôi phục được, không xóa hẳn. ' +
            'Ảnh là đường dẫn URL bên ngoài thì chỉ bỏ bản ghi.'
          }
          actionLabel="Gỡ khỏi thư viện"
          path="/api/images/library/remove"
          body={{brandId, imageId: image.id}}
        />

        {formOpen && (
          <VStack gap={2}>
            <Text type="supporting" color="secondary" display="block">
              Tag do Ember hoặc model của ứng dụng chủ tạo khi NHÌN
              ảnh thật ở ngoài admin — dán vào đây, core kiểm tra
              đúng khuôn (cụm ngắn, có giới hạn số lượng) rồi mới
              lưu; sai khuôn thì lỗi hiện nguyên văn.
            </Text>
            <TextArea
              label="Chủ thể (mỗi cụm một dòng hoặc cách nhau dấu phẩy)"
              placeholder="vd: hủ mắm cá lóc"
              value={subjects}
              rows={2}
              onChange={v => setSubjects(v)}
            />
            <TextArea
              label="Vật thể"
              placeholder="vd: lá chuối, chén sành"
              value={objects}
              rows={2}
              onChange={v => setObjects(v)}
            />
            <TextInput
              label="Bối cảnh (một câu ngắn)"
              placeholder="vd: bếp quê miền Tây buổi sớm"
              value={scene}
              onChange={v => setScene(v)}
            />
            <TextInput
              label="Màu chủ đạo"
              placeholder="vd: nâu ấm, xanh lá"
              value={colours}
              onChange={v => setColours(v)}
            />
            <Switch
              label="Có chữ trong ảnh"
              value={textInImage}
              onChange={v => setTextInImage(v)}
            />
            <HStack gap={2}>
              <Button
                label={saving ? 'Đang lưu…' : 'Lưu tag AI'}
                variant="primary"
                size="sm"
                isLoading={saving}
                clickAction={submitTags}
              />
            </HStack>
          </VStack>
        )}
      </VStack>
    </Card>
  );
}
