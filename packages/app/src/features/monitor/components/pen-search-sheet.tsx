import { useEffect, useState } from 'react';

import { StatusColors } from '@/common/constants/theme';
import { ListItem, Section } from '@/components/ui/card';
import { StatusPill } from '@/components/ui/chip';
import { EmptyState, LoadingState } from '@/components/ui/feedback';
import { TextField } from '@/components/ui/fields';
import { Sheet } from '@/components/ui/sheet';
import { getMotherCycleLabel, getMotherStyleKey } from '../lib/cycle-utils';
import { searchBatches, searchMothers } from '../lib/api';
import type { AnimalRow, BatchRow, EnvironmentType } from '../types';
import { ENV_TYPE_LABELS } from '../types';

export type SearchJumpTarget =
  | {
      kind: 'mother';
      animal: AnimalRow;
      environmentType: EnvironmentType;
      environmentId: string;
      barnId: string;
      penId: string;
    }
  | {
      kind: 'batch';
      batch: BatchRow;
      environmentType: EnvironmentType;
      environmentId: string;
      barnId: string;
      penId: string;
    };

function motherJumpTarget(animal: AnimalRow): SearchJumpTarget | null {
  const pen = animal.pen;
  const environmentId = pen?.barn?.environmentId;
  const environmentType = pen?.barn?.environment?.type;
  if (!pen || !animal.penId || !environmentId || !environmentType) return null;
  return {
    kind: 'mother', animal, environmentType, environmentId, barnId: pen.barnId, penId: animal.penId,
  };
}

function batchJumpTarget(batch: BatchRow): SearchJumpTarget | null {
  const environmentType = batch.environment?.type;
  if (!batch.penId || !batch.environmentId || !environmentType || !batch.pen) return null;
  return {
    kind: 'batch', batch, environmentType, environmentId: batch.environmentId, barnId: batch.pen.barnId, penId: batch.penId,
  };
}

export function PenSearchSheet({
  farmId,
  token,
  onClose,
  onJump,
}: {
  farmId: string;
  token: string;
  onClose: () => void;
  onJump: (target: SearchJumpTarget) => void;
}) {
  const [query, setQuery] = useState('');
  const [mothers, setMothers] = useState<AnimalRow[]>([]);
  const [batches, setBatches] = useState<BatchRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchError, setSearchError] = useState(false);

  useEffect(() => {
    const term = query.trim();
    const timer = setTimeout(() => {
      if (term.length < 2) {
        setMothers([]);
        setBatches([]);
        setLoading(false);
        setSearchError(false);
        return;
      }
      setLoading(true);
      setSearchError(false);
      void Promise.all([
        searchMothers(token, farmId, term),
        searchBatches(token, farmId, term),
      ])
        .then(([m, b]) => {
          setMothers(m);
          setBatches(b);
        })
        .catch(() => setSearchError(true))
        .finally(() => setLoading(false));
    }, term.length < 2 ? 0 : 300);
    return () => clearTimeout(timer);
  }, [query, token, farmId]);

  function handlePress(target: SearchJumpTarget | null) {
    if (!target) return;
    onJump(target);
  }

  const hasQuery = query.trim().length >= 2;
  const hasResults = mothers.length > 0 || batches.length > 0;

  return (
    <Sheet open onClose={onClose} title="Buscar" snapPoints={['80%']}>
      <TextField placeholder="Arete o código de lote" accessibilityLabel="Buscar por arete o código de lote" value={query} onChangeText={setQuery} autoFocus autoCorrect={false} />
      {!hasQuery ? (
        <EmptyState icon="search" title="Escribe al menos 2 letras o números" />
      ) : loading ? (
        <LoadingState label="Buscando…" />
      ) : searchError ? (
        <EmptyState icon="search" title="No se pudo buscar" message="Intenta de nuevo." />
      ) : !hasResults ? (
        <EmptyState icon="search" title={`Sin resultados para "${query.trim()}"`} />
      ) : (
        <>
          {mothers.length > 0 ? (
            <Section title={`Madres (${mothers.length})`} list>
              {mothers.map((m, i) => <MotherResultRow key={m.id} first={i === 0} animal={m} onPress={() => handlePress(motherJumpTarget(m))} />)}
            </Section>
          ) : null}
          {batches.length > 0 ? (
            <Section title={`Lotes (${batches.length})`} list>
              {batches.map((b, i) => <BatchResultRow key={b.id} first={i === 0} batch={b} onPress={() => handlePress(batchJumpTarget(b))} />)}
            </Section>
          ) : null}
        </>
      )}
    </Sheet>
  );
}

function place(jumpable: boolean, envType: EnvironmentType | undefined, penCode: string | undefined) {
  return jumpable ? [envType ? ENV_TYPE_LABELS[envType] : null, `Jaula ${penCode}`].filter(Boolean).join(' · ') : 'Sin jaula asignada';
}

function MotherResultRow({ animal, first, onPress }: { animal: AnimalRow; first: boolean; onPress: () => void }) {
  const jumpable = !!motherJumpTarget(animal);
  const colors = StatusColors.light[getMotherStyleKey(animal)];
  const cycleLabel = getMotherCycleLabel(animal);
  return (
    <ListItem
      first={first}
      title={animal.earTag}
      subtitle={place(jumpable, animal.pen?.barn?.environment?.type, animal.pen?.code)}
      onPress={jumpable ? onPress : undefined}
      right={cycleLabel ? <StatusPill label={cycleLabel} color={{ fg: colors.accent, bg: colors.bg }} style={{ alignSelf: 'center' }} /> : undefined}
    />
  );
}

function BatchResultRow({ batch, first, onPress }: { batch: BatchRow; first: boolean; onPress: () => void }) {
  const jumpable = !!batchJumpTarget(batch);
  return (
    <ListItem
      first={first}
      title={batch.code}
      subtitle={place(jumpable, batch.environment?.type, batch.pen?.code)}
      onPress={jumpable ? onPress : undefined}
      right={<StatusPill label={`${batch.currentQuantity} cerdos`} style={{ alignSelf: 'center' }} />}
    />
  );
}
