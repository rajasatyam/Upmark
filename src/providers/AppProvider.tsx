import { useEffect, useMemo, useState, type PropsWithChildren } from 'react';
import { ActivityIndicator, AppState, Pressable, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import NetInfo from '@react-native-community/netinfo';
import { focusManager, onlineManager } from '@tanstack/react-query';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import * as SplashScreen from 'expo-splash-screen';
import { initializeStorage } from '@/services/storage';
import { authService } from '@/services/auth/session';
import { CACHE_AGE, createQueryPersister, queryClient, shouldPersistQuery } from '@/services/query';
import { useAuthStore } from '@/stores/auth';
import { checkMinimumVersion } from '@/services/updates';

void SplashScreen.preventAutoHideAsync().catch(() => undefined);
onlineManager.setEventListener((setOnline) =>
  NetInfo.addEventListener((state) =>
    setOnline(state.isConnected !== false && state.isInternetReachable !== false),
  ),
);

export function AppProvider({ children }: PropsWithChildren) {
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const accountId = useAuthStore((state) => state.account?.id ?? 'signed-out');
  const persister = useMemo(() => createQueryPersister(accountId), [accountId]);
  useEffect(() => {
    let mounted = true;
    void initializeStorage()
      .then(() => authService.initialize())
      .then(() => {
        if (mounted) setReady(true);
        void checkMinimumVersion();
      })
      .catch(() => {
        if (mounted) setFailed(true);
      })
      .finally(() => {
        void SplashScreen.hideAsync().catch(() => undefined);
      });
    return () => {
      mounted = false;
    };
  }, [attempt]);
  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      focusManager.setFocused(state === 'active');
      if (state === 'active') void checkMinimumVersion();
    });
    return () => sub.remove();
  }, []);
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        {ready ? (
          <PersistQueryClientProvider
            key={accountId}
            client={queryClient}
            persistOptions={{
              persister,
              maxAge: CACHE_AGE,
              buster: 'upmark-events-v1',
              dehydrateOptions: {
                shouldDehydrateQuery: (query) => shouldPersistQuery(query, accountId),
              },
            }}
          >
            {children}
          </PersistQueryClientProvider>
        ) : (
          <View
            style={{
              flex: 1,
              backgroundColor: '#080D18',
              justifyContent: 'center',
              alignItems: 'center',
              padding: 24,
            }}
          >
            {failed ? (
              <>
                <Text style={{ color: '#FFFFFF', marginBottom: 20 }}>
                  Secure storage could not be opened.
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => {
                    setFailed(false);
                    setAttempt((value) => value + 1);
                  }}
                >
                  <Text style={{ color: '#72E7BC', padding: 16 }}>Retry startup</Text>
                </Pressable>
              </>
            ) : (
              <ActivityIndicator color="#72E7BC" />
            )}
          </View>
        )}
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
