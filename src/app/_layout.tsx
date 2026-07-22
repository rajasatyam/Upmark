import '@/theme/global.css';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { AppProvider } from '@/providers/AppProvider';
import { useAuthStore } from '@/stores/auth';
import { usePreferences } from '@/stores/preferences';
import { useAppTheme } from '@/theme/useAppTheme';
import { AppBackground } from '@/features/customization/AppBackground';
import { EmptyState, Screen } from '@/components/ui';
import { UpdateGate } from '@/components/layout/UpdateGate';

export { ErrorBoundary } from 'expo-router';

function Navigation() {
  const status = useAuthStore((state) => state.status);
  const motion = usePreferences((state) => state.motion);
  const renewalRequired = useAuthStore((state) => state.renewalRequired);
  const { colors, isDark } = useAppTheme();
  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <AppBackground />
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <UpdateGate>
        {status === 'booting' ? (
          <Screen>
            <EmptyState title="UpMark" detail="Restoring your saved session…" loading />
          </Screen>
        ) : (
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: 'transparent' },
              animation: motion ? 'slide_from_right' : 'none',
            }}
          >
            <Stack.Screen name="index" />
            <Stack.Protected guard={status === 'signedOut' || renewalRequired}>
              <Stack.Screen name="(auth)" />
            </Stack.Protected>
            <Stack.Protected guard={status === 'signedIn'}>
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="subject/[id]" />
              <Stack.Screen name="calculator" />
              <Stack.Screen name="identity" />
              <Stack.Screen name="assignments" />
              <Stack.Screen name="pdp" />
              <Stack.Screen name="customize" />
              <Stack.Screen name="settings" />
            </Stack.Protected>
          </Stack>
        )}
      </UpdateGate>
    </View>
  );
}

export default function RootLayout() {
  return (
    <AppProvider>
      <Navigation />
    </AppProvider>
  );
}
