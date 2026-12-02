'use client';

import {useEffect, useState, type ReactNode} from 'react';
import {Card} from '@astryxdesign/core/Card';
import {Collapsible} from '@astryxdesign/core/Collapsible';
import {VStack} from '@astryxdesign/core/Layout';
import {Heading, Text} from '@astryxdesign/core/Text';

export function ConfigSection({id, title, description, children}: {
  id: string;
  title: string;
  description: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const openTarget = () => {
      if (window.location.hash === `#${id}`) setOpen(true);
    };
    const openClickedTarget = (event: MouseEvent) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      const link = target.closest('a');
      if (link && link.pathname === window.location.pathname && link.hash === `#${id}`) setOpen(true);
    };
    openTarget();
    window.addEventListener('hashchange', openTarget);
    document.addEventListener('click', openClickedTarget);
    return () => {
      window.removeEventListener('hashchange', openTarget);
      document.removeEventListener('click', openClickedTarget);
    };
  }, [id]);

  return <Card padding={4}>
    <VStack gap={1}>
      <Heading level={2} id={id}>{title}</Heading>
      <Text color="secondary">{description}</Text>
      <Collapsible trigger={open ? `Thu gọn ${title}` : `Xem và chỉnh sửa ${title}`} isOpen={open} onOpenChange={setOpen}>
        <VStack gap={3}>{children}</VStack>
      </Collapsible>
    </VStack>
  </Card>;
}
