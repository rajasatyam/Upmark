import { useState } from 'react';
import { BookOpen } from 'lucide-react-native';
import { View } from 'react-native';
import { ERP_ORIGIN } from '@/services/api/config';
import { Button, Card, Label, Screen, openLink } from '@/components/ui';
import { useAppTheme } from '@/theme/useAppTheme';
export function AssignmentsScreen() {
  const { colors } = useAppTheme();
  const [error, setError] = useState('');
  return (
    <Screen title="Assignments" subtitle="Your coursework" back>
      <Card style={{ gap: 18, marginTop: 20, paddingVertical: 30 }}>
        <View style={{ alignItems: 'center' }}>
          <BookOpen size={38} color={colors.violet} />
        </View>
        <Label size={20} weight="700" style={{ textAlign: 'center' }}>
          Check your college portal
        </Label>
        <Label muted style={{ textAlign: 'center' }}>
          Assignments are not available in UpMark yet. Visit your college ERP portal for current
          coursework and submission information.
        </Label>
        <Button title="Open college ERP" onPress={() => openLink(ERP_ORIGIN, setError)} />
        {error && <Label color={colors.danger}>{error}</Label>}
      </Card>
    </Screen>
  );
}
