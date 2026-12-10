import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { Spacing } from '@/common/constants/theme';
import { EnvironmentCardSkeleton } from '@/features/monitor/components/skeletons';
import type { EnvironmentSummary, EnvironmentType } from '@/features/monitor/types';
import { ENV_TYPE_LABELS } from '@/features/monitor/types';

export function EnvironmentSelector({
  selectedType,
  envs,
  loading,
  selectedEnvId,
  onSelect,
  onAddMother,
}: {
  selectedType: EnvironmentType;
  envs: EnvironmentSummary[];
  loading: boolean;
  selectedEnvId: string | null;
  onSelect: (envId: string) => void;
  onAddMother?: () => void;
}) {
  return (
    <View style={styles.section}>
      <View style={styles.sectionRow}>
        <Text style={styles.sectionLabel}>
          AMBIENTES · {ENV_TYPE_LABELS[selectedType]}
        </Text>
        {selectedType === 'REPRODUCTION' && onAddMother && (
          <Pressable style={styles.addMotherBtn} onPress={onAddMother}>
            <Text style={styles.addMotherBtnText}>+ Reproductor</Text>
          </Pressable>
        )}
      </View>

      {envs.length === 0 && loading ? (
        <EnvironmentCardSkeleton />
      ) : envs.length === 0 ? (
        <Text style={styles.emptyText}>
          No hay ambientes de {ENV_TYPE_LABELS[selectedType].toLowerCase()}.
        </Text>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={styles.envCardRow}>
            {envs.map((env) => {
              const isSelected = selectedEnvId === env.id;
              return (
                <Pressable
                  key={env.id}
                  onPress={() => onSelect(env.id)}
                  style={[styles.envCard, isSelected && styles.envCardSelected]}>
                  <Text style={styles.envCardName} numberOfLines={1}>
                    {env.name ?? env.code}
                  </Text>
                  <Text style={styles.envCardCode}>{env.code}</Text>
                  <Text style={styles.envCardMeta}>
                    {env.barns.length} {env.barns.length === 1 ? 'galpón' : 'galpones'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    marginTop: Spacing.three,
    gap: Spacing.two,
  },
  sectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sectionLabel: {
    fontSize: 10,
    fontFamily: 'GeistMono_600SemiBold',
    color: '#94a3b8',
    letterSpacing: 1.2,
  },
  emptyText: {
    fontSize: 13,
    color: '#94a3b8',
    fontFamily: 'GeistMono_400Regular',
    paddingVertical: Spacing.two,
  },

  addMotherBtn: {
    paddingHorizontal: Spacing.two,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: '#0f172a',
  },
  addMotherBtnText: {
    fontSize: 12,
    fontFamily: 'GeistMono_600SemiBold',
    color: '#ffffff',
  },

  envCardRow: {
    flexDirection: 'row',
    gap: Spacing.two,
    paddingVertical: 2,
  },
  envCard: {
    width: 148,
    padding: Spacing.three,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#ffffff',
    gap: 3,
  },
  envCardSelected: {
    borderColor: '#0f172a',
    backgroundColor: '#f8fafc',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 2,
  },
  envCardName: {
    fontSize: 14,
    fontFamily: 'GeistMono_600SemiBold',
    color: '#0f172a',
  },
  envCardCode: {
    fontSize: 11,
    fontFamily: 'GeistMono_400Regular',
    color: '#94a3b8',
  },
  envCardMeta: {
    fontSize: 12,
    fontFamily: 'GeistMono_400Regular',
    color: '#64748b',
    marginTop: 2,
  },
});
