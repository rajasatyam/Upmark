import { useState } from 'react';
import { Pressable, Switch, View } from 'react-native';
import * as Application from 'expo-application';
import { router } from 'expo-router';
import { usePreferences, type ThemePreference } from '@/stores/preferences';
import { useAuthStore } from '@/stores/auth';
import { checkForUpdates, applyUpdate, useUpdateStore } from '@/services/updates';
import { useAppTheme } from '@/theme/useAppTheme';
import { Button, Card, Label, Screen, Section } from '@/components/ui';

export default function Settings() {
  const { colors } = useAppTheme();
  const theme = usePreferences((state) => state.theme);
  const setTheme = usePreferences((state) => state.setTheme);
  const motion = usePreferences((state) => state.motion);
  const setMotion = usePreferences((state) => state.setMotion);
  const renewal = useAuthStore((state) => state.renewalRequired);
  const available = useUpdateStore((state) => state.available);
  const [checking, setChecking] = useState(false);
  const [applying, setApplying] = useState(false);
  const [message, setMessage] = useState('');
  return (
    <Screen title="Settings" subtitle="Your preferences" back>
      {renewal && (
        <Card style={{ gap: 12 }}>
          <Label weight="700" color={colors.warning}>
            Sign in to synchronize
          </Label>
          <Label muted size={12}>
            Your session needs renewal. Saved attendance remains available.
          </Label>
          <Button title="Sign in again" onPress={() => router.push('/(auth)/login')} />
        </Card>
      )}
      <Section title="Appearance">
        <Card style={{ gap: 15 }}>
          <Label size={13} weight="600">
            Color theme
          </Label>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            {(['system', 'dark', 'light'] as ThemePreference[]).map((option) => (
              <Pressable
                key={option}
                accessibilityRole="button"
                accessibilityState={{ selected: option === theme }}
                onPress={() => setTheme(option)}
                style={{
                  flex: 1,
                  borderRadius: 12,
                  alignItems: 'center',
                  paddingVertical: 12,
                  backgroundColor: option === theme ? colors.accentSoft : colors.raised,
                  borderWidth: 1,
                  borderColor: option === theme ? colors.accent : colors.border,
                }}
              >
                <Label size={12} color={option === theme ? colors.accent : colors.text}>
                  {option.charAt(0).toUpperCase() + option.slice(1)}
                </Label>
              </Pressable>
            ))}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Label size={13} weight="600">
                Motion effects
              </Label>
              <Label size={11} muted>
                Respects system reduced motion settings.
              </Label>
            </View>
            <Switch
              accessibilityLabel="Motion effects"
              value={motion}
              onValueChange={setMotion}
              trackColor={{ true: colors.accent, false: colors.border }}
            />
          </View>
          <Button
            title="Backgrounds & widgets"
            variant="secondary"
            onPress={() => router.push('/customize')}
          />
        </Card>
      </Section>
      <Section title="Application updates">
        <Card style={{ gap: 13 }}>
          <Label size={15} weight="700">
            UpMark {Application.nativeApplicationVersion ?? '2.0.0'}
          </Label>
          <Label muted size={12}>
            Build {Application.nativeBuildVersion ?? 'development'}
          </Label>
          <Button
            title="Check for updates"
            variant="secondary"
            loading={checking}
            onPress={async () => {
              setChecking(true);
              try {
                const result = await checkForUpdates();
                setMessage(result.message);
              } catch {
                setMessage('Could not check for updates. Please try again.');
              } finally {
                setChecking(false);
              }
            }}
          />
          {available && (
            <Button
              title="Download & restart"
              loading={applying}
              onPress={async () => {
                setApplying(true);
                try {
                  await applyUpdate();
                  setMessage('No new update was downloaded. Check again shortly.');
                } catch (cause) {
                  setMessage(
                    cause instanceof Error
                      ? cause.message
                      : 'Update failed. Your installed version is still available.',
                  );
                } finally {
                  setApplying(false);
                }
              }}
            />
          )}
          {message && (
            <Label size={12} color={colors.warning}>
              {message}
            </Label>
          )}
          <Label muted size={11}>
            Some upgrades require a new app version from Google Play.
          </Label>
        </Card>
      </Section>
      <Section title="Your saved data">
        <Card style={{ gap: 10 }}>
          <Label muted size={12}>
            Attendance is saved on this device for offline access. Every screen shows when it last
            synchronized. Signing out removes your account, saved attendance and widget data.
          </Label>
          <Label muted size={12}>
            ERP credentials are protected by Android secure storage. They are used only to
            authenticate with your college ERP.
          </Label>
        </Card>
      </Section>
    </Screen>
  );
}
