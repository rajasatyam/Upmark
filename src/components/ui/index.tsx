import { memo, useEffect, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  AppState,
  Linking,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNetInfo } from '@react-native-community/netinfo';
import { ArrowLeft, ArrowUpRight, RefreshCw, WifiOff } from 'lucide-react-native';
import { router, useSegments } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useAppTheme } from '@/theme/useAppTheme';
import { useAuthStore } from '@/stores/auth';

export function Label({
  children,
  muted = false,
  size = 14,
  weight = '400',
  color,
  style,
}: {
  children: ReactNode;
  muted?: boolean;
  size?: number;
  weight?: '400' | '500' | '600' | '700' | '800';
  color?: string;
  style?: StyleProp<import('react-native').TextStyle>;
}) {
  const { colors } = useAppTheme();
  return (
    <Text
      style={[
        {
          color: color ?? (muted ? colors.muted : colors.text),
          fontSize: size,
          fontWeight: weight,
          lineHeight: size * 1.45,
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  const { colors } = useAppTheme();
  return (
    <View
      className="rounded-2xl"
      style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }, style]}
    >
      {children}
    </View>
  );
}

export function Button({
  title,
  onPress,
  loading = false,
  variant = 'primary',
  disabled = false,
  icon,
}: {
  title: string;
  onPress: () => void | Promise<unknown>;
  loading?: boolean;
  disabled?: boolean;
  variant?: 'primary' | 'secondary' | 'danger';
  icon?: ReactNode;
}) {
  const { colors } = useAppTheme();
  const fg =
    variant === 'primary'
      ? colors.accent === '#83E3BF'
        ? '#10251F'
        : '#FFFFFF'
      : variant === 'danger'
        ? colors.danger
        : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      disabled={disabled || loading}
      onPress={() => {
        void Haptics.selectionAsync().catch(() => undefined);
        void onPress();
      }}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor:
            variant === 'primary'
              ? colors.accent
              : variant === 'danger'
                ? colors.dangerSoft
                : colors.raised,
          opacity: disabled || loading ? 0.55 : pressed ? 0.75 : 1,
        },
      ]}
    >
      {loading ? <ActivityIndicator color={fg} /> : icon}
      <Label color={fg} weight="700">
        {title}
      </Label>
    </Pressable>
  );
}

export function Header({
  title,
  subtitle,
  back = false,
  action,
}: {
  title: string;
  subtitle?: string;
  back?: boolean;
  action?: ReactNode;
}) {
  const { colors } = useAppTheme();
  return (
    <View style={styles.header}>
      {back && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Go back"
          hitSlop={12}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)'))}
          style={styles.back}
        >
          <ArrowLeft size={22} color={colors.text} />
        </Pressable>
      )}
      <View style={{ flex: 1 }}>
        {subtitle && (
          <Label
            size={11}
            color={colors.accent}
            weight="700"
            style={{ letterSpacing: 1.6, marginBottom: 4 }}
          >
            {subtitle.toUpperCase()}
          </Label>
        )}
        <Label size={27} weight="700">
          {title}
        </Label>
      </View>
      {action}
    </View>
  );
}

export function Screen({
  children,
  title,
  subtitle,
  back,
  action,
  refreshing = false,
  onRefresh,
  scroll = true,
}: {
  children: ReactNode;
  title?: string;
  subtitle?: string;
  back?: boolean;
  action?: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  scroll?: boolean;
}) {
  const { colors } = useAppTheme();
  const renewal = useAuthStore((state) => state.renewalRequired);
  const segments = useSegments();
  const content = (
    <>
      {renewal && segments[0] !== '(auth)' && (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/(auth)/login')}
          style={{ padding: 12, borderRadius: 12, backgroundColor: colors.accentSoft }}
        >
          <Label size={12} color={colors.accent} weight="600">
            Saved attendance · sign in to synchronize →
          </Label>
        </Pressable>
      )}
      {title && <Header title={title} subtitle={subtitle} back={back} action={action} />}
      {children}
    </>
  );
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ flex: 1 }}>
      {scroll ? (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.screen}
          refreshControl={
            onRefresh ? (
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor={colors.accent}
                colors={[colors.accent]}
              />
            ) : undefined
          }
        >
          {content}
        </ScrollView>
      ) : (
        <View style={[styles.screen, { flex: 1, paddingBottom: 0 }]}>{content}</View>
      )}
    </SafeAreaView>
  );
}

export function Section({
  title,
  detail,
  children,
}: {
  title: string;
  detail?: string;
  children: ReactNode;
}) {
  return (
    <View style={{ gap: 12 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Label size={17} weight="700">
          {title}
        </Label>
        {detail && (
          <Label size={12} muted>
            {detail}
          </Label>
        )}
      </View>
      {children}
    </View>
  );
}

export function EmptyState({
  title,
  detail,
  retry,
  loading = false,
}: {
  title: string;
  detail: string;
  retry?: () => void;
  loading?: boolean;
}) {
  const { colors } = useAppTheme();
  return (
    <Card style={{ gap: 14, paddingVertical: 30 }}>
      {loading ? (
        <View style={{ gap: 12 }}>
          <ActivityIndicator color={colors.accent} size="large" />
          <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={{ gap: 9, paddingVertical: 8 }}
          >
            {[0.85, 0.6, 0.72].map((width) => (
              <View
                key={width}
                style={{
                  height: 13,
                  width: `${width * 100}%`,
                  borderRadius: 7,
                  backgroundColor: colors.raised,
                }}
              />
            ))}
          </View>
        </View>
      ) : (
        <View
          style={{
            alignSelf: 'center',
            width: 44,
            height: 4,
            borderRadius: 2,
            backgroundColor: colors.accent,
          }}
        />
      )}
      <Label size={18} weight="700" style={{ textAlign: 'center' }}>
        {title}
      </Label>
      <Label muted style={{ textAlign: 'center' }}>
        {detail}
      </Label>
      {retry && (
        <Button
          title="Try again"
          variant="secondary"
          onPress={retry}
          icon={<RefreshCw size={16} color={colors.text} />}
        />
      )}
    </Card>
  );
}

export const SyncStatus = memo(function SyncStatus({
  updatedAt,
  fetching = false,
  error,
  retry,
}: {
  updatedAt: number;
  fetching?: boolean;
  error?: Error | null;
  retry?: () => void;
}) {
  const { colors } = useAppTheme();
  const net = useNetInfo();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => {
      if (AppState.currentState === 'active') setNow(Date.now());
    }, 60_000);
    return () => clearInterval(timer);
  }, []);
  const offline = net.isConnected === false || net.isInternetReachable === false;
  const stale = updatedAt > 0 && now - updatedAt > 5 * 60_000;
  const stamp = updatedAt
    ? new Date(updatedAt).toLocaleString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : 'Not synchronized';
  return (
    <View accessibilityLiveRegion="polite" style={{ gap: 7 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7 }}>
        {offline ? (
          <WifiOff size={13} color={colors.warning} />
        ) : fetching ? (
          <ActivityIndicator size="small" color={colors.accent} />
        ) : (
          <View
            style={{
              width: 6,
              height: 6,
              borderRadius: 3,
              backgroundColor: stale ? colors.warning : colors.accent,
            }}
          />
        )}
        <Label size={11} muted>
          {offline
            ? 'Offline · saved data'
            : fetching
              ? 'Synchronizing'
              : stale
                ? 'Saved data'
                : 'Last synchronized'}{' '}
          · {stamp}
        </Label>
      </View>
      {error && (
        <Pressable onPress={retry} accessibilityRole={retry ? 'button' : undefined}>
          <Label size={12} color={colors.warning}>
            {updatedAt ? 'Could not refresh. Showing saved data. ' : ''}
            {error.message}
            {retry ? ' Tap to retry.' : ''}
          </Label>
        </Pressable>
      )}
    </View>
  );
});

export function RowLink({
  title,
  detail,
  onPress,
  icon,
}: {
  title: string;
  detail?: string;
  onPress: () => void;
  icon: ReactNode;
}) {
  const { colors } = useAppTheme();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.rowLink,
        { borderColor: colors.border, opacity: pressed ? 0.6 : 1 },
      ]}
    >
      {icon}
      <View style={{ flex: 1 }}>
        <Label weight="600">{title}</Label>
        {detail && (
          <Label size={12} muted>
            {detail}
          </Label>
        )}
      </View>
      <ArrowUpRight size={17} color={colors.muted} />
    </Pressable>
  );
}

export async function openLink(url: string, onError?: (message: string) => void) {
  try {
    await Linking.openURL(url);
  } catch {
    onError?.('Unable to open this link. Please try again.');
  }
}

const styles = StyleSheet.create({
  screen: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 36,
    gap: 22,
    width: '100%',
    maxWidth: 760,
    alignSelf: 'center',
  },
  card: { padding: 18, borderWidth: 1, borderRadius: 18 },
  button: {
    minHeight: 48,
    paddingHorizontal: 18,
    paddingVertical: 12,
    borderRadius: 13,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 2 },
  back: { paddingVertical: 12, paddingRight: 4 },
  rowLink: {
    flexDirection: 'row',
    gap: 14,
    alignItems: 'center',
    paddingVertical: 15,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
});
