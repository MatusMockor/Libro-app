import { useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, Text, View } from 'react-native';
import Svg, { Ellipse, G } from 'react-native-svg';
import { t, type MessageKey } from '../i18n';
import { colors, spacing, typography } from '../theme/tokens';
import { bothRenderable, elementIdsOf } from './tree-growth';
import { layoutTree, type RenderableTree } from './tree-layouts';
import { TreeShapes } from './tree-shapes';

const GROW_DURATION_MS = 1200;
const GROUND_RATIO = 0.55;
const GROUND_HEIGHT = 8;
const NOTHING_FRESH: ReadonlySet<string> = new Set();

const GROW_EASING = Easing.out((progress) => Easing.cubic(progress));

const AnimatedG = Animated.createAnimatedComponent(G);

const STAGE_DESCRIPTIONS: ReadonlyMap<string, MessageKey> = new Map<string, MessageKey>([
  ['seed', 'tree.description.seed'],
  ['sapling', 'tree.description.sapling'],
  ['young', 'tree.description.young'],
  ['mature', 'tree.description.mature'],
]);

export interface TreeViewProps {
  readonly tree: RenderableTree;
  readonly height: number;
  readonly grownFrom?: RenderableTree | undefined;
  readonly accessibilityLabel?: string | undefined;
}

export function TreeView({ tree, height, grownFrom, accessibilityLabel }: TreeViewProps) {
  const layout = useMemo(() => layoutTree(tree), [tree]);
  const fresh = useMemo(() => freshIdsOf(tree, grownFrom), [tree, grownFrom]);
  const opacity = useGrowIn(tree, fresh.size > 0);

  if (layout === undefined) {
    return (
      <View style={[styles.unsupported, { height }]}>
        <Text style={styles.unsupportedText}>{t('tree.unsupported')}</Text>
      </View>
    );
  }

  const { minX, minY, maxX, maxY } = layout.bounds;

  return (
    <View
      accessible
      accessibilityRole="image"
      accessibilityLabel={accessibilityLabel ?? describe(tree)}
      style={{ height }}
    >
      <Svg
        width="100%"
        height="100%"
        viewBox={[minX, minY, maxX - minX, maxY - minY].join(' ')}
        preserveAspectRatio="xMidYMax meet"
      >
        <Ellipse
          cx={0}
          cy={GROUND_HEIGHT / 2}
          rx={maxX * GROUND_RATIO}
          ry={GROUND_HEIGHT}
          fill={colors.line}
        />
        <TreeShapes layout={layout} include={(id) => !fresh.has(id)} />
        <AnimatedG opacity={opacity}>
          <TreeShapes layout={layout} include={(id) => fresh.has(id)} />
        </AnimatedG>
      </Svg>
    </View>
  );
}

function freshIdsOf(tree: RenderableTree, grownFrom: RenderableTree | undefined) {
  if (grownFrom === undefined || !bothRenderable(tree, grownFrom)) {
    return NOTHING_FRESH;
  }

  const known = elementIdsOf(grownFrom);

  return new Set([...elementIdsOf(tree)].filter((id) => !known.has(id)));
}

function useGrowIn(tree: RenderableTree, animate: boolean): Animated.Value {
  const [opacity] = useState(() => new Animated.Value(1));

  useEffect(() => {
    if (!animate) {
      opacity.setValue(1);

      return;
    }

    opacity.setValue(0);
    const animation = Animated.timing(opacity, {
      toValue: 1,
      duration: GROW_DURATION_MS,
      easing: GROW_EASING,
      useNativeDriver: false,
    });
    let cancelled = false;
    void AccessibilityInfo.isReduceMotionEnabled().then((reduced) => {
      if (cancelled) {
        return;
      }

      if (reduced) {
        opacity.setValue(1);

        return;
      }

      animation.start();
    });

    return () => {
      cancelled = true;
      animation.stop();
    };
  }, [opacity, animate, tree]);

  return opacity;
}

function describe(tree: RenderableTree): string {
  return t(STAGE_DESCRIPTIONS.get(tree.stage) ?? 'tree.description.other');
}

const styles = StyleSheet.create({
  unsupported: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  unsupportedText: {
    ...typography.body,
    color: colors.textMuted,
    textAlign: 'center',
  },
});
