'use client';

import {useEffect, useState} from 'react';
import {useRouter} from 'next/navigation';
import {Banner} from '@astryxdesign/core/Banner';
import {Button} from '@astryxdesign/core/Button';
import {HStack, VStack} from '@astryxdesign/core/Layout';
import {Text} from '@astryxdesign/core/Text';
import {TextInput} from '@astryxdesign/core/TextInput';
import {errorOf, postJson} from '@/lib/ui';

type Status = {configured: boolean; source: 'local' | 'environment' | 'none'};

export function IntegrationCredential({kind, brandId = ''}: {kind: 'serpapi' | 'wordpress'; brandId?: string}) {
  const router = useRouter();
  const [status, setStatus] = useState<Status | null>(null);
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  useEffect(() => {
    let active = true;
    postJson('/api/integrations/credential', {kind, brandId, action: 'status'}).then(result => {
      if (!active) return;
      const failure = errorOf(result);
      if (failure) setError(failure);
      else setStatus(result as Status);
    }).catch(() => {if (active) setError('Không đọc được trạng thái kết nối.');});
    return () => {active = false;};
  }, [kind, brandId]);
  const update = async (action: 'save' | 'delete') => {
    setBusy(true); setError(null); setMessage(null);
    try {
      const result = await postJson('/api/integrations/credential', {kind, brandId, action, ...(action === 'save' ? {value} : {})});
      const failure = errorOf(result);
      if (failure) {setError(failure); return;}
      setStatus(result as Status); setValue('');
      setConfirmDelete(false); router.refresh();
      setMessage(action === 'save' ? 'Đã lưu trên máy chạy core.' : 'Đã xóa thông tin kết nối local.');
    } catch {setError('Không cập nhật được. Kiểm tra kết nối core rồi thử lại.');}
    finally {setBusy(false);}
  };
  const label = kind === 'serpapi' ? 'SerpApi API key' : 'Mật khẩu ứng dụng WordPress';
  return <VStack gap={2}>
    <Text color="secondary">{!status ? 'Đang kiểm tra cấu hình…' : status.source === 'environment' ? 'Đang dùng biến môi trường; thay đổi tại môi trường chạy core.' : status.configured ? 'Đã cấu hình. Nhập giá trị mới để thay thế.' : 'Chưa cấu hình.'}</Text>
    {status?.source !== 'environment' && status && <>
      <TextInput type="password" label={label} value={value} onChange={setValue} autoComplete="off" onEnter={() => {if (value.trim() && !busy) void update('save');}} />
      <Text type="supporting" color="secondary">Giá trị được lưu local, không hiển thị lại và không đi qua công cụ MCP.</Text>
      <HStack gap={2}>
        <Button label={busy ? 'Đang lưu…' : 'Lưu thông tin kết nối'} variant="secondary" isLoading={busy} isDisabled={busy || !value.trim()} clickAction={() => update('save')} />
        {status.configured && !confirmDelete && <Button label="Xóa thông tin đã lưu" variant="ghost" isDisabled={busy} onClick={() => setConfirmDelete(true)} />}
      </HStack>
      {confirmDelete && <VStack gap={2}><Text>Bạn sẽ cần nhập lại thông tin này để sử dụng kết nối.</Text><HStack gap={2}><Button label="Xác nhận xóa" variant="secondary" isDisabled={busy} clickAction={() => update('delete')} /><Button label="Hủy" variant="ghost" isDisabled={busy} onClick={() => setConfirmDelete(false)} /></HStack></VStack>}
    </>}
    {error && <Banner status="error" title="Chưa cập nhật được" description={error} />}
    {message && <Banner status="success" title={message} />}
  </VStack>;
}
