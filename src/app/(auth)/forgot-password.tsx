import { useState } from 'react';
import { ERP_ORIGIN } from '@/services/api/config';
import { Button, Card, Label, Screen, openLink } from '@/components/ui';
import { useAppTheme } from '@/theme/useAppTheme';
export default function ForgotPassword() {
  const [error, setError] = useState<string | null>(null);
  const { colors } = useAppTheme();
  return (
    <Screen title="Account recovery" subtitle="Get back on track" back>
      <Card style={{ gap: 16 }}>
        <Label size={18} weight="700">
          Recover your ERP account
        </Label>
        <Label muted>
          Open your college ERP portal to use its account recovery options, or contact your college
          ERP administrator for help.
        </Label>
        <Label muted size={12}>
          Password reset is managed by your college. UpMark cannot reset your ERP password.
        </Label>
        <Button title="Open college ERP" onPress={() => openLink(ERP_ORIGIN, setError)} />
        {error && <Label color={colors.danger}>{error}</Label>}
      </Card>
    </Screen>
  );
}
