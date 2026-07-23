import { useCallback, useState } from 'react';
import { View, useWindowDimensions } from 'react-native';
import Barcode from 'react-native-barcode-svg';
import { BadgeCheck } from 'lucide-react-native';
import { useAuthStore } from '@/stores/auth';
import { useProfile } from '@/hooks/queries';
import { getStudentBarcode } from '@/features/identity/studentBarcode';
import { Card, EmptyState, Label, Screen } from '@/components/ui';
import { useAppTheme } from '@/theme/useAppTheme';

export default function Identity() {
  const username = useAuthStore((state) => state.account?.username ?? '');
  const profile = useProfile();
  const value = getStudentBarcode(username);
  const { colors } = useAppTheme();
  const { width } = useWindowDimensions();
  const [error, setError] = useState(false);
  const onError = useCallback(() => setError(true), []);
  return (
    <Screen title="E-Identity" subtitle="Your student identity" back>
      <Card style={{ padding: 24, gap: 22, marginTop: 25 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <BadgeCheck color={colors.accent} size={27} />
          <View style={{ flex: 1 }}>
            <Label size={18} weight="700">
              {profile.data?.fullName || 'Student identity'}
            </Label>
            <Label size={11} muted>
              AKGEC · STUDENT ID
            </Label>
          </View>
        </View>
        {value && !error ? (
          <>
            <View
              accessible
              accessibilityLabel={`Student barcode ${value}`}
              style={{
                backgroundColor: '#FFFFFF',
                borderRadius: 12,
                paddingVertical: 25,
                paddingHorizontal: 16,
                alignItems: 'center',
              }}
            >
              <Barcode
                value={value}
                format="CODE39"
                singleBarWidth={2}
                height={110}
                maxWidth={Math.min(width - 124, 560)}
                lineColor="#000000"
                backgroundColor="#FFFFFF"
                onError={onError}
              />
            </View>
            <Label size={18} weight="600" style={{ textAlign: 'center', letterSpacing: 2 }}>
              {value}
            </Label>
            <Label muted size={12} style={{ textAlign: 'center' }}>
              Show this barcode at your college scanner.
            </Label>
          </>
        ) : (
          <EmptyState
            title="Barcode unavailable"
            detail="Your ERP username does not provide a supported student barcode. Check your account with the college ERP administrator."
          />
        )}
      </Card>
      <Label muted size={11} style={{ textAlign: 'center' }}>
        Available offline after signing in.
      </Label>
    </Screen>
  );
}
