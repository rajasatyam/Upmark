import { useState } from 'react';
import { TextInput, View } from 'react-native';
import { calculateAttendance } from '@/features/attendance/calculations';
import { useAppTheme } from '@/theme/useAppTheme';
import { Card, Label } from '@/components/ui';

export function Calculator({
  present,
  total,
  target = 75,
}: {
  present: number;
  total: number;
  target?: number;
}) {
  const [misses, setMisses] = useState('0');
  const { colors } = useAppTheme();
  const parsed = Number(misses);
  const valid = /^\d{1,5}$/.test(misses) && Number.isSafeInteger(parsed);
  const result = calculateAttendance(present, total, target, valid ? parsed : 0);
  return (
    <Card style={{ gap: 14 }}>
      <Label size={17} weight="700">
        Plan your next classes
      </Label>
      <Label muted size={12}>
        Based on {present} attended out of {total} classes. Your target is {target}%.
      </Label>
      <Label size={12} weight="600">
        Additional classes you might miss
      </Label>
      <TextInput
        accessibilityLabel="Additional classes to miss"
        value={misses}
        onChangeText={setMisses}
        keyboardType="number-pad"
        maxLength={5}
        selectTextOnFocus
        style={{
          color: colors.text,
          backgroundColor: colors.raised,
          borderRadius: 12,
          padding: 14,
          fontSize: 18,
          minHeight: 50,
        }}
      />
      {!valid ? (
        <Label color={colors.danger} size={12}>
          Enter a whole number from 0 to 99999.
        </Label>
      ) : (
        <View style={{ gap: 10 }}>
          {[
            { label: 'You can currently miss', value: `${result.canMiss} classes` },
            {
              label: `Attend consecutively to reach ${target}%`,
              value: `${result.mustAttend} classes`,
            },
            {
              label: `Attendance after missing ${parsed}`,
              value:
                result.projectedPercentage === null
                  ? 'No classes yet'
                  : `${result.projectedPercentage.toFixed(2)}%`,
            },
            { label: 'Then attend to recover', value: `${result.requiredAfterMisses} classes` },
          ].map((item) => (
            <View
              key={item.label}
              style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 16 }}
            >
              <Label muted size={12} style={{ flex: 1 }}>
                {item.label}
              </Label>
              <Label size={13} weight="600">
                {item.value}
              </Label>
            </View>
          ))}
        </View>
      )}
      <Label size={11} muted>
        Projection only. It does not change your ERP records.
      </Label>
    </Card>
  );
}
