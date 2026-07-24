import { useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';
import LottieView from 'lottie-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, { FadeIn, useReducedMotion } from 'react-native-reanimated';
import { usePreferences } from '@/stores/preferences';
import { useAppTheme } from '@/theme/useAppTheme';

export const backgrounds = [
  { id: 'none', name: 'Still', kind: 'Minimal' },
  { id: 'night', name: 'Night', kind: 'Animated' },
  { id: 'valley', name: 'Valley', kind: 'Animated' },
  { id: 'train', name: 'Train', kind: 'Animated' },
  { id: 'planet', name: 'Planet', kind: 'Animated' },
  { id: 'aurora', name: 'Aurora', kind: 'Gradient' },
  { id: 'ocean', name: 'Ocean', kind: 'Gradient' },
  { id: 'ember', name: 'Ember', kind: 'Gradient' },
  { id: 'forest', name: 'Forest', kind: 'Gradient' },
  { id: 'violet', name: 'Violet', kind: 'Gradient' },
] as const;
const animations: Record<string, ReturnType<typeof require>> = {
  night: require('../../../assets/animations/night.json'),
  valley: require('../../../assets/animations/valley.json'),
  train: require('../../../assets/animations/train.json'),
  planet: require('../../../assets/animations/planet.json'),
};
const gradients: Record<string, readonly [string, string, string]> = {
  aurora: ['#141840', '#020617', '#1C1736'],
  ocean: ['#0F2027', '#203A43', '#2C5364'],
  ember: ['#200122', '#6F0000', '#200122'],
  forest: ['#0D2B1A', '#134E5E', '#071A10'],
  violet: ['#1A0533', '#0D001A', '#2D0657'],
};

export function AppBackground() {
  const { colors, isDark } = useAppTheme();
  const selected = usePreferences((state) => state.background);
  const motion = usePreferences((state) => state.motion);
  const reducedMotion = useReducedMotion();
  const animation = useRef<LottieView>(null);
  const [active, setActive] = useState(AppState.currentState === 'active');
  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) =>
      setActive(state === 'active'),
    );
    return () => subscription.remove();
  }, []);
  useEffect(() => {
    if (active && motion && !reducedMotion) animation.current?.play();
    else animation.current?.pause();
  }, [active, motion, reducedMotion, selected]);
  const source = animations[selected];
  const gradient = gradients[selected];
  return (
    <View
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, { backgroundColor: colors.background }]}
    >
      <Animated.View
        key={selected}
        entering={motion && !reducedMotion ? FadeIn.duration(450) : undefined}
        style={StyleSheet.absoluteFill}
      >
        <View style={[StyleSheet.absoluteFill, { opacity: isDark ? 0.3 : 0.09 }]}>
          {source ? (
            <LottieView
              ref={animation}
              source={source}
              autoPlay={active && motion && !reducedMotion}
              loop
              style={StyleSheet.absoluteFill}
              resizeMode="cover"
            />
          ) : gradient ? (
            <LinearGradient colors={gradient} style={StyleSheet.absoluteFill} />
          ) : null}
        </View>
      </Animated.View>
    </View>
  );
}
