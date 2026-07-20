import React, { useEffect } from 'react';
import { View, StyleSheet } from 'react-native';
import Animated, {
  useSharedValue,
  useAnimatedStyle,
  withRepeat,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { useThemeColor } from '@/hooks/use-theme-color';

interface SkeletonLoaderProps {
  width?: number | string;
  height?: number;
  borderRadius?: number;
  style?: any;
  variant?: 'box' | 'text' | 'avatar' | 'card';
}

/**
 * Skeleton Loader Component
 * Displays an animated pulsing gray box while content is loading
 * Lightweight and performant for older Android devices
 */
export const SkeletonLoader: React.FC<SkeletonLoaderProps> = ({
  width = '100%',
  height = 16,
  borderRadius = 8,
  style,
  variant = 'box',
}) => {
  const opacity = useSharedValue(0.5);
  const backgroundColor = useThemeColor({ light: '#E0E0E0', dark: '#2C2C2C' }, 'icon');

  useEffect(() => {
    opacity.value = withRepeat(
      withTiming(1, {
        duration: 800,
        easing: Easing.inOut(Easing.ease),
      }),
      -1,
      true
    );
  }, [opacity]);

  const animatedStyle = useAnimatedStyle(() => {
    return {
      opacity: opacity.value,
    };
  });

  let dimensions = { width, height };
  if (variant === 'avatar') {
    dimensions = { width: 48, height: 48 };
  } else if (variant === 'card') {
    dimensions = { width: '100%', height: 120 };
  } else if (variant === 'text') {
    dimensions = { width: '100%', height: 16 };
  }

  const calculatedBorderRadius =
    variant === 'avatar' ? 24 : borderRadius;

  return (
    <Animated.View
      style={[
        styles.skeleton,
        {
          ...dimensions,
          backgroundColor,
          borderRadius: calculatedBorderRadius,
        },
        animatedStyle,
        style,
      ]}
    />
  );
};

/**
 * Skeleton List Component
 * Displays multiple skeleton loaders in a list pattern
 */
interface SkeletonListProps {
  count?: number;
  itemHeight?: number;
  itemGap?: number;
  style?: any;
}

export const SkeletonList: React.FC<SkeletonListProps> = ({
  count = 3,
  itemHeight = 60,
  itemGap = 12,
  style,
}) => {
  return (
    <View style={[styles.skeletonList, style]}>
      {Array.from({ length: count }).map((_, index) => (
        <View key={index} style={{ marginBottom: index < count - 1 ? itemGap : 0 }}>
          <SkeletonLoader height={itemHeight} />
        </View>
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  skeleton: {
    overflow: 'hidden',
  },
  skeletonList: {
    width: '100%',
  },
});
