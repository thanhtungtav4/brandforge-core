'use client';

import {useState} from 'react';
import {useRouter} from 'next/navigation';
import {Badge} from '@astryxdesign/core/Badge';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import {TextArea} from '@astryxdesign/core/TextArea';
import {TextInput} from '@astryxdesign/core/TextInput';
import type {FactEntry, FactsDoc} from '@/lib/core/tools';
import {truncateText} from '@/lib/labels';
import {errorOf, postJson} from '@/lib/ui';

/**
 * Direct facts view/edit for one brand (gap #5) — the structured
 * form mirrors the pack page's fact form (review M6): the core's
 * fact fields, one input each, lists as comma-separated text.
 * Saving goes through save_facts: the core schema-checks the
 * whole document BEFORE writing, so a bad value comes back as an
 * error and nothing is written. Lorebook entries are carried
 * through untouched and shown read-only — they are edited via
 * the research pack, not here.
 */

function asText(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (Array.isArray(value)) return value.join(', ');
  return String(value);
}

function parseList(text: string): string[] {
  return text
    .split(/[,\n]/)
    .map(s => s.trim())
    .filter(Boolean);
}

/** '' → null (field omitted); a finite number → it; else 'invalid'. */
function parseNumber(text: string): number | null | 'invalid' {
  const t = text.trim();
  if (t === '') return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : 'invalid';
}

export function FactsPanel({
  brandId,
  doc,
}: {
  brandId: string;
  doc: FactsDoc | null;
}) {
  const router = useRouter();
  const facts = doc?.facts ?? {};
  const entries: FactEntry[] = doc?.entries ?? [];

  const [priceDisplay, setPriceDisplay] = useState(asText(facts.price_display));
  const [pricePer250g, setPricePer250g] = useState(
    asText(facts.price_vnd_per_250g),
  );
  const [packWeightG, setPackWeightG] = useState(asText(facts.pack_weight_g));
  const [packWeightsG, setPackWeightsG] = useState(
    asText(facts.pack_weights_g),
  );
  const [origins, setOrigins] = useState(asText(facts.origins));
  const [knownPrices, setKnownPrices] = useState(
    asText(facts.known_prices_vnd),
  );
  const [deliveryDays, setDeliveryDays] = useState(asText(facts.delivery_days));
  const [roastWeekday, setRoastWeekday] = useState(asText(facts.roast_weekday));
  const [note, setNote] = useState(doc?.note ?? '');

  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    setError(null);
    setMessage(null);

    const price = parseNumber(pricePer250g);
    const weight = parseNumber(packWeightG);
    const weights = parseList(packWeightsG).map(parseNumber);
    const prices = parseList(knownPrices).map(parseNumber);
    if (
      price === 'invalid' ||
      weight === 'invalid' ||
      weights.includes('invalid') ||
      prices.includes('invalid')
    ) {
      return setError(
        'Các trường giá / khối lượng phải là số (danh sách: các số cách nhau bằng dấu phẩy).',
      );
    }

    const f: Record<string, unknown> = {...facts};
    for (const key of ['price_display', 'price_vnd_per_250g', 'pack_weight_g', 'pack_weights_g', 'origins', 'known_prices_vnd', 'delivery_days', 'roast_weekday']) delete f[key];
    if (priceDisplay.trim()) f.price_display = priceDisplay.trim();
    if (price !== null) f.price_vnd_per_250g = price;
    if (weight !== null) f.pack_weight_g = weight;
    if (weights.length) f.pack_weights_g = weights;
    const originList = parseList(origins);
    if (originList.length) f.origins = originList;
    if (prices.length) f.known_prices_vnd = prices;
    if (deliveryDays.trim()) f.delivery_days = deliveryDays.trim();
    if (roastWeekday.trim()) f.roast_weekday = roastWeekday.trim();

    const out: Record<string, unknown> = {...doc, facts: f, entries};
    delete out.note;
    if (note.trim()) out.note = note.trim();
    if (doc?.simulated !== undefined) out.simulated = doc.simulated;

    setSaving(true);
    try {
      const result = await postJson('/api/facts', {brandId, facts: out});
      const err = errorOf(result);
      if (err) return setError(err);
      setMessage('Đã lưu sự kiện — cổng kiểm tra sẽ dùng bộ sự kiện mới này.');
      router.refresh();
    } finally {
      setSaving(false);
    }
  };

  return (
    <VStack gap={3}>
      {!doc && (
        <Text display="block">
          Brand này chưa có hồ sơ sự kiện. Điền tối thiểu giá, khối lượng
          gói và nguồn gốc rồi lưu — hồ sơ sẽ được tạo qua đường lưu của
          core.
        </Text>
      )}
      {doc?.simulated && <Badge label="GIẢ LẬP" variant="warning" />}
      <TextInput
        label="Giá hiển thị"
        placeholder="vd: 100.000đ"
        value={priceDisplay}
        onChange={v => setPriceDisplay(v)}
      />
      <TextInput
        label="Giá (đồng/250g)"
        description="Để trống nếu brand không bán theo 250g — giá hiển thị có số là đủ."
        placeholder="vd: 185000"
        value={pricePer250g}
        onChange={v => setPricePer250g(v)}
      />
      <TextInput
        label="Khối lượng gói chính (g)"
        placeholder="vd: 500"
        value={packWeightG}
        onChange={v => setPackWeightG(v)}
      />
      <TextInput
        label="Các cỡ gói (g, cách nhau bằng dấu phẩy)"
        placeholder="vd: 250, 500, 1000"
        value={packWeightsG}
        onChange={v => setPackWeightsG(v)}
      />
      <TextInput
        label="Nguồn gốc (cách nhau bằng dấu phẩy)"
        placeholder="vd: Châu Đốc An Giang"
        value={origins}
        onChange={v => setOrigins(v)}
      />
      <TextInput
        label="Các giá đã biết khác (đồng, cách nhau bằng dấu phẩy)"
        description="Giá đã kiểm chứng ngoài giá chính — cổng dùng để không báo nhầm."
        placeholder="vd: 90000, 110000"
        value={knownPrices}
        onChange={v => setKnownPrices(v)}
      />
      <TextInput
        label="Thời gian giao"
        placeholder="vd: 2-3 ngày"
        value={deliveryDays}
        onChange={v => setDeliveryDays(v)}
      />
      <TextInput
        label="Ngày rang"
        placeholder="vd: thứ Ba"
        value={roastWeekday}
        onChange={v => setRoastWeekday(v)}
      />
      <TextArea
        label="Ghi chú nguồn gốc"
        description="Sự kiện lấy từ đâu, hôm nào, mâu thuẫn nào đã biết — giữ lại để lần kiểm sau còn căn cứ."
        value={note}
        rows={3}
        onChange={v => setNote(v)}
      />
      {entries.length > 0 && (
        <VStack gap={1}>
          <Text weight="semibold" display="block">
            Mục lorebook ({entries.length}) — giữ nguyên khi lưu
          </Text>
          {entries.map(e => (
            <Text key={e.id} type="supporting" color="secondary" display="block">
              {e.id}: {truncateText(e.content, 160)}
            </Text>
          ))}
        </VStack>
      )}
      {message && <Banner status="success" title={message} />}
      {error && <Banner status="error" title="Lỗi" description={error} />}
      <HStack gap={2}>
        <Button
          label={saving ? 'Đang lưu…' : 'Lưu sự kiện'}
          variant="primary"
          size="sm"
          isLoading={saving}
          clickAction={save}
        />
      </HStack>
    </VStack>
  );
}
