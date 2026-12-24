import type { Draft } from '@/common/hooks/use-draft';
import { Banner } from './feedback';

/** Avisa que el formulario se abrió con lo que había quedado a medias. */
export function DraftNotice({ draft }: { draft: Draft }) {
  if (!draft.restoredAt) return null;
  return (
    <Banner
      tone="info"
      message={`Sigues con tu borrador, guardado ${when(draft.restoredAt)}.`}
      actionLabel="Empezar de cero"
      onAction={draft.discard}
    />
  );
}

function when(at: number) {
  const d = new Date(at);
  const two = (n: number) => String(n).padStart(2, '0');
  const day = d.toDateString() === new Date().toDateString() ? 'hoy' : `el ${two(d.getDate())}/${two(d.getMonth() + 1)}`;
  return `${day} a las ${two(d.getHours())}:${two(d.getMinutes())}`;
}
