import { useColorScheme } from 'react-native';
import { usePreferences } from '@/stores/preferences';

const dark = {
  background: '#0B1018',
  surface: '#141C28',
  raised: '#1C2735',
  text: '#F0F4F8',
  muted: '#93A2B5',
  border: '#263344',
  accent: '#83E3BF',
  accentSoft: '#183A31',
  violet: '#B4A6F8',
  danger: '#FF9A9C',
  dangerSoft: '#3F252D',
  warning: '#E8C184',
};
const light = {
  background: '#F2F5F8',
  surface: '#FFFFFF',
  raised: '#EAF0F5',
  text: '#172534',
  muted: '#596A7D',
  border: '#D7E0E8',
  accent: '#167653',
  accentSoft: '#DCF3E9',
  violet: '#6A50C4',
  danger: '#B42C43',
  dangerSoft: '#FCE5E9',
  warning: '#8B610F',
};

export function useAppTheme() {
  const preference = usePreferences((state) => state.theme);
  const system = useColorScheme();
  const isDark = preference === 'dark' || (preference === 'system' && system !== 'light');
  return { isDark, colors: isDark ? dark : light };
}
