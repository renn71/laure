import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { Fonts, C, Spacing } from '@/common/constants/theme';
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
  const canAdd = selectedType === 'REPRODUCTION' && !!onAddMother;
  // Con un solo ambiente la pestaña de arriba ya lo dice todo.
  if (envs.length === 1 && !canAdd) return null;

  return (
    <View style={styles.section}>
      <View style={styles.sectionRow}>
        <Text style={styles.sectionLabel}>
          {ENV_TYPE_LABELS[selectedType]}
        </Text>
        {canAdd && (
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
      ) : envs.length === 1 ? null : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={styles.envCardRow}>
            {envs.map((env) => {
              const isSelected = selectedEnvId === env.id;
              return (
                <Pressable
                  key={env.id}
                  onPress={() => onSelect(env.id)}
                  style={[styles.envCard, isSelected && styles.envCardSelected]}>
                  <Text style={[styles.envCardName, isSelected && { color: C.primaryStrong }]} numberOfLines={1}>
                    {env.name ?? env.code}
                  </Text>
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
  sectionLabel: { fontFamily: Fonts.display, fontSize: 14, lineHeight: 18, color: C.text },
  emptyText: {
    fontSize: 13,
    color: C.textSubtle,
    fontFamily: Fonts.sans,
    paddingVertical: Spacing.two,
  },

  addMotherBtn: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: C.primary,
  },
  addMotherBtnText: {
    fontSize: 12,
    fontFamily: Fonts.semibold,
    color: C.onPrimary,
  },

  envCardRow: {
    flexDirection: 'row',
    gap: Spacing.two,
    paddingVertical: 2,
  },
  envCard: {
    minWidth: 118,
    maxWidth: 200,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: C.border,
    backgroundColor: C.surface,
    gap: 1,
  },
  envCardSelected: {
    borderColor: C.primaryStrong,
    backgroundColor: C.primarySoft,
  },
  envCardName: {
    fontSize: 13,
    lineHeight: 17,
    fontFamily: Fonts.bold,
    color: C.text,
  },
  envCardMeta: {
    fontSize: 12,
    fontFamily: Fonts.sans,
    color: C.textMuted,
  },
});
