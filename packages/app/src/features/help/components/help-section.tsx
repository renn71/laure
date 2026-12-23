import type { ReactNode } from 'react';

import { Section } from '@/components/ui/card';

export function HelpSection({ title, children }: { title: string; children: ReactNode }) {
  return <Section title={title}>{children}</Section>;
}
