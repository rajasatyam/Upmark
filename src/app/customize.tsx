import { useState } from 'react';
import { Pressable, Switch, View } from 'react-native';
import { Check, MoonStar, Mountain, Orbit, TrainFront, Wallpaper } from 'lucide-react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { usePreferences } from '@/stores/preferences';
import { useAppTheme } from '@/theme/useAppTheme';
import { backgrounds } from '@/features/customization/AppBackground';
import { pinWidget } from '@/services/widgets';
import { Button, Card, Label, Screen, Section } from '@/components/ui';

const previewColors: Record<string, readonly [string, string]> = {
  none: ['#17222E', '#17222E'],
  night: ['#0C1731', '#382965'],
  valley: ['#315C64', '#9DAE83'],
  train: ['#463B5B', '#BD8382'],
  planet: ['#241F51', '#8B6DA1'],
  aurora: ['#141840', '#1C1736'],
  ocean: ['#0F2027', '#2C5364'],
  ember: ['#200122', '#6F0000'],
  forest: ['#0D2B1A', '#134E5E'],
  violet: ['#1A0533', '#2D0657'],
};

export default function Customize() {
  const background = usePreferences((state) => state.background);
  const setBackground = usePreferences((state) => state.setBackground);
  const motion = usePreferences((state) => state.motion);
  const setMotion = usePreferences((state) => state.setMotion);
  const reducedMotion = useReducedMotion();
  const { colors } = useAppTheme();
  const [message, setMessage] = useState('');
  const [pinning, setPinning] = useState<'detailed' | 'compact' | null>(null);
  async function pin(kind: 'detailed' | 'compact') {
    setPinning(kind);
    setMessage('');
    try {
      const supported = await pinWidget(kind);
      setMessage(
        supported
          ? 'Widget request sent. Finish adding it on your home screen.'
          : 'Your launcher does not support direct adding. Long-press your home screen, choose Widgets, then UpMark.',
      );
    } catch {
      setMessage(
        'Unable to add the widget. Long-press your home screen and find UpMark in Widgets.',
      );
    } finally {
      setPinning(null);
    }
  }
  return (
    <Screen title="Make it yours" subtitle="Appearance & widgets" back>
      <Section title="Choose your background" detail="Saved automatically">
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          {backgrounds.map((item) => {
            const Icon =
              item.id === 'night'
                ? MoonStar
                : item.id === 'valley'
                  ? Mountain
                  : item.id === 'train'
                    ? TrainFront
                    : item.id === 'planet'
                      ? Orbit
                      : Wallpaper;
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`${item.name}, ${item.kind}`}
                accessibilityState={{ selected: item.id === background }}
                key={item.id}
                onPress={() => setBackground(item.id)}
                style={{
                  width: '47.5%',
                  borderRadius: 16,
                  overflow: 'hidden',
                  borderWidth: 2,
                  borderColor: background === item.id ? colors.accent : colors.border,
                }}
              >
                <LinearGradient
                  colors={previewColors[item.id] ?? ['#141840', '#1C1736']}
                  style={{ height: 92, padding: 13, alignItems: 'flex-end' }}
                >
                  <Icon color="#FFFFFFBB" size={25} />
                  {background === item.id && (
                    <View
                      style={{
                        position: 'absolute',
                        bottom: 12,
                        left: 12,
                        backgroundColor: '#FFFFFF',
                        borderRadius: 20,
                        padding: 3,
                      }}
                    >
                      <Check size={13} color="#163E31" />
                    </View>
                  )}
                </LinearGradient>
                <View style={{ padding: 12, backgroundColor: colors.surface }}>
                  <Label weight="600">{item.name}</Label>
                  <Label muted size={10}>
                    {item.kind}
                  </Label>
                </View>
              </Pressable>
            );
          })}
        </View>
      </Section>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ flex: 1 }}>
          <Label weight="600">Animate backgrounds</Label>
          <Label muted size={11}>
            {reducedMotion
              ? 'Paused while system reduced motion is enabled.'
              : 'Animations pause when UpMark is in the background.'}
          </Label>
        </View>
        <Switch
          accessibilityLabel="Animate backgrounds"
          value={motion && !reducedMotion}
          disabled={reducedMotion}
          onValueChange={setMotion}
          trackColor={{ true: colors.accent, false: colors.border }}
        />
      </Card>
      <Section title="Attendance on your home screen">
        <Card style={{ gap: 13 }}>
          <Label size={15} weight="700">
            Detailed widget
          </Label>
          <Label muted size={12}>
            A progress ring, class counts and your attendance allowance.
          </Label>
          <Button
            title="Add detailed widget"
            variant="secondary"
            loading={pinning === 'detailed'}
            disabled={pinning !== null}
            onPress={() => pin('detailed')}
          />
        </Card>
        <Card style={{ gap: 13 }}>
          <Label size={15} weight="700">
            Compact widget
          </Label>
          <Label muted size={12}>
            The essentials, with refresh one tap away.
          </Label>
          <Button
            title="Add compact widget"
            variant="secondary"
            loading={pinning === 'compact'}
            disabled={pinning !== null}
            onPress={() => pin('compact')}
          />
        </Card>
        <Label muted size={11}>
          Widgets show your latest semester. Android schedules background updates and may delay them
          to save battery.
        </Label>
        {message && (
          <Label size={12} color={colors.accent}>
            {message}
          </Label>
        )}
      </Section>
    </Screen>
  );
}
