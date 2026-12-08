import { useState } from 'react';
import { View } from 'react-native';

import { Spacing } from '@/common/constants/theme';
import { Button } from '@/components/ui/button';
import { Card, ListItem, Section } from '@/components/ui/card';
import { Banner } from '@/components/ui/feedback';
import { Screen, ScreenHeader } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { DIAGNOSTIC_PROBLEMS, type DiagnosticProblem, type DiagnosticResult } from '@greeet/shared/health/diagnostic-tree';

function Bullets({ title, items }: { title: string; items: string[] }) {
  return (
    <View style={{ gap: Spacing.one }}>
      <Text variant="small">{title}</Text>
      {items.map((i) => (
        <Text key={i} variant="muted">
          • {i}
        </Text>
      ))}
    </View>
  );
}

function Result({ result }: { result: DiagnosticResult }) {
  return (
    <View style={{ gap: Spacing.three }}>
      <Text variant="h4">{result.title}</Text>
      <Bullets title="Causas probables" items={result.causes} />
      <Bullets title="Qué revisar" items={result.check} />
      <Bullets title="Qué hacer" items={result.actions} />
    </View>
  );
}

/** Guía sanitaria paso a paso (misma que la web, funciona sin señal: los datos van en la app). */
export default function DiagnosticScreen() {
  const [problem, setProblem] = useState<DiagnosticProblem | null>(null);
  const [path, setPath] = useState<string[]>([]);
  const node = problem ? problem.nodes[path[path.length - 1]] : null;

  return (
    <Screen tabs={false} header={<ScreenHeader title="Guía sanitaria" back />}>
      <View style={{ gap: Spacing.four }}>
        <Banner tone="info" icon="stethoscope" message="Es una ayuda para orientarte, no un diagnóstico: consulta a tu veterinario antes de tratar." />
        {!problem || !node ? (
          <Section title="¿Qué problema ves?">
            {DIAGNOSTIC_PROBLEMS.map((p, i) => (
              <ListItem
                key={p.id}
                first={i === 0}
                icon="stethoscope"
                title={p.title}
                subtitle={p.description}
                chevron
                onPress={() => {
                  setProblem(p);
                  setPath([p.root]);
                }}
              />
            ))}
          </Section>
        ) : (
          <Card>
            <View style={{ gap: Spacing.three }}>
              <Text variant="large">{problem.title}</Text>
              {'result' in node ? (
                <Result result={node.result} />
              ) : (
                <>
                  <Text variant="h4">{node.question}</Text>
                  {node.hint ? <Text variant="muted">{node.hint}</Text> : null}
                  {node.options.map((o) => (
                    <Button key={o.next} variant="outline" label={o.label} block onPress={() => setPath((p) => [...p, o.next])} />
                  ))}
                </>
              )}
              <View style={{ flexDirection: 'row', gap: Spacing.two, flexWrap: 'wrap' }}>
                {path.length > 1 && <Button variant="ghost" label="Atrás" icon="arrow-left" onPress={() => setPath((p) => p.slice(0, -1))} />}
                <Button
                  variant="ghost"
                  label="Otro problema"
                  icon="undo"
                  onPress={() => {
                    setProblem(null);
                    setPath([]);
                  }}
                />
              </View>
            </View>
          </Card>
        )}
      </View>
    </Screen>
  );
}
