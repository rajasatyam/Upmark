import { memo } from 'react';
import { View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { Label } from '@/components/ui';
import { useAppTheme } from '@/theme/useAppTheme';

export const AttendanceRing = memo(function AttendanceRing({
  percentage,
  size = 134,
  target = 75,
}: {
  percentage: number | null;
  size?: number;
  target?: number;
}) {
  const { colors } = useAppTheme();
  const radius = (size - 14) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = Math.min(100, Math.max(0, percentage ?? 0));
  return (
    <View
      accessible
      accessibilityLabel={
        percentage === null
          ? 'No attendance recorded'
          : `Attendance ${percentage.toFixed(1)} percent; target ${target} percent`
      }
      style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}
    >
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={colors.raised}
          strokeWidth={8}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={percentage !== null && percentage < target ? colors.warning : colors.accent}
          strokeWidth={8}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={circumference * (1 - progress / 100)}
          rotation={-90}
          origin={`${size / 2}, ${size / 2}`}
        />
      </Svg>
      <Label size={size > 110 ? 28 : 20} weight="700">
        {percentage === null ? '—' : `${percentage.toFixed(1)}%`}
      </Label>
      <Label size={10} muted>
        ATTENDANCE
      </Label>
    </View>
  );
});
