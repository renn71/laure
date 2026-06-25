import { StyleSheet, View } from 'react-native';

import { Skeleton, SkeletonRow } from '@/common/components/skeleton';
import { Spacing } from '@/common/constants/theme';

export function EnvironmentCardSkeleton() {
  return (
    <SkeletonRow gap={Spacing.two}>
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} width={148} height={70} borderRadius={10} />
      ))}
    </SkeletonRow>
  );
}

export function BarnChipSkeleton() {
  return (
    <SkeletonRow gap={Spacing.two}>
      {[0, 1, 2, 3].map((i) => (
        <Skeleton key={i} width={84} height={34} borderRadius={8} />
      ))}
    </SkeletonRow>
  );
}

export function FloorPlanSkeleton({ rows = 3, cols = 4 }: { rows?: number; cols?: number }) {
  return (
    <View style={styles.grid}>
      {Array.from({ length: rows }).map((_, r) => (
        <SkeletonRow key={r} gap={Spacing.two}>
          {Array.from({ length: cols }).map((_, c) => (
            <Skeleton key={c} width={80} height={80} borderRadius={10} />
          ))}
        </SkeletonRow>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: { gap: Spacing.two },
});
