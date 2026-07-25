import { useState, type ReactNode } from 'react';
import * as Application from 'expo-application';
import { checkForUpdates, checkMinimumVersion, useUpdateStore } from '@/services/updates';
import { Button, Card, Label, Screen, openLink } from '@/components/ui';
import { useAppTheme } from '@/theme/useAppTheme';

export function UpdateGate({ children }: { children: ReactNode }) {
  const required = useUpdateStore((state) => state.required);
  const minVersion = useUpdateStore((state) => state.minVersion);
  const [message, setMessage] = useState('');
  const [checking, setChecking] = useState(false);
  const { colors } = useAppTheme();
  if (!required) return children;
  return (
    <Screen title="An update is needed" subtitle="Keep UpMark working">
      <Card style={{ gap: 18 }}>
        <Label>
          Install UpMark {minVersion} or newer to continue. Your saved attendance stays on this
          device.
        </Label>
        <Button
          title="Update on Google Play"
          onPress={() =>
            openLink(
              `https://play.google.com/store/apps/details?id=${Application.applicationId ?? 'app.bdcoe.upmark'}`,
              setMessage,
            )
          }
        />
        <Button
          title="Check again"
          variant="secondary"
          loading={checking}
          onPress={async () => {
            setChecking(true);
            try {
              await checkMinimumVersion(true);
              const result = await checkForUpdates();
              setMessage(result.message);
            } catch {
              setMessage('Could not check for updates. Please try again.');
            } finally {
              setChecking(false);
            }
          }}
        />
        {message && (
          <Label color={colors.warning} size={12}>
            {message}
          </Label>
        )}
      </Card>
    </Screen>
  );
}
