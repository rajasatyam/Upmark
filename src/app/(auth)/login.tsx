import { useRef, useState } from 'react';
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Switch,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { Eye, EyeOff, LockKeyhole } from 'lucide-react-native';
import { authService } from '@/services/auth/session';
import { errorMessage } from '@/services/api/errors';
import { useAuthStore } from '@/stores/auth';
import { useAppTheme } from '@/theme/useAppTheme';
import { Button, Card, Label, Screen } from '@/components/ui';

export default function Login() {
  const account = useAuthStore((state) => state.account);
  const renewal = useAuthStore((state) => state.renewalRequired);
  const sessionError = useAuthStore((state) => state.error);
  const { colors } = useAppTheme();
  const [username, setUsername] = useState(account?.username ?? '');
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [visible, setVisible] = useState(false);
  const [loading, setLoading] = useState(false);
  const [cleaning, setCleaning] = useState(false);
  const [cleanupError, setCleanupError] = useState<string | null>(null);
  const submitting = useRef(false);
  const [error, setError] = useState<string | null>(null);
  async function retryCleanup() {
    if (submitting.current) return;
    submitting.current = true;
    setCleaning(true);
    setCleanupError(null);
    try {
      await authService.logout();
    } catch {
      setCleanupError('Secure credential cleanup could not finish. Please try again.');
    } finally {
      submitting.current = false;
      setCleaning(false);
    }
  }
  async function login() {
    if (submitting.current) return;
    if (!username.trim() || !password) {
      setError('Enter your ERP username and password.');
      return;
    }
    submitting.current = true;
    setLoading(true);
    setError(null);
    try {
      await authService.login(username.trim(), password, remember);
      setPassword('');
      router.replace('/(tabs)');
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  }
  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Screen>
        <View style={{ marginTop: 38, gap: 13 }}>
          <Image
            source={require('../../../assets/images/icon.png')}
            style={{ width: 60, height: 60, borderRadius: 16 }}
            accessibilityLabel="UpMark"
          />
          <Label size={12} color={colors.accent} weight="700" style={{ letterSpacing: 2 }}>
            UPMARK
          </Label>
          <Label size={34} weight="700">
            {renewal ? 'Welcome back.' : 'Every class counts.'}
          </Label>
          <Label muted size={15}>
            {renewal
              ? 'Sign in again to synchronize your attendance. Your saved records are still available.'
              : 'A clearer picture of your attendance, one day at a time.'}
          </Label>
        </View>
        {(sessionError || cleanupError || cleaning) && (
          <Card style={{ gap: 12 }}>
            <Label color={colors.warning} size={13}>
              {sessionError ?? cleanupError ?? 'Removing saved credentials…'}
            </Label>
            <Button
              title="Retry cleanup"
              variant="secondary"
              loading={cleaning}
              disabled={loading}
              onPress={retryCleanup}
            />
          </Card>
        )}
        <Card style={{ gap: 16 }}>
          <Label size={19} weight="700">
            Sign in to ERP
          </Label>
          <Label size={12} weight="600">
            Username
          </Label>
          <TextInput
            accessibilityLabel="ERP username"
            placeholder="Your ERP username"
            placeholderTextColor={colors.muted}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="username"
            textContentType="username"
            value={username}
            onChangeText={setUsername}
            editable={!loading && !cleaning}
            returnKeyType="next"
            style={{
              borderRadius: 12,
              padding: 14,
              color: colors.text,
              backgroundColor: colors.raised,
              minHeight: 50,
            }}
          />
          <Label size={12} weight="600">
            Password
          </Label>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              backgroundColor: colors.raised,
              borderRadius: 12,
            }}
          >
            <TextInput
              accessibilityLabel="ERP password"
              placeholder="Your password"
              placeholderTextColor={colors.muted}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="current-password"
              textContentType="password"
              secureTextEntry={!visible}
              value={password}
              onChangeText={setPassword}
              editable={!loading && !cleaning}
              returnKeyType="go"
              onSubmitEditing={() => {
                void login();
              }}
              style={{ flex: 1, padding: 14, color: colors.text, minHeight: 50 }}
            />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={visible ? 'Hide password' : 'Show password'}
              hitSlop={8}
              onPress={() => setVisible(!visible)}
              style={{ padding: 13 }}
            >
              {visible ? (
                <EyeOff size={19} color={colors.muted} />
              ) : (
                <Eye size={19} color={colors.muted} />
              )}
            </Pressable>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Label size={12} weight="600">
                Keep me signed in
              </Label>
              <Label muted size={11}>
                Securely save credentials on this device for ERP re-login.
              </Label>
            </View>
            <Switch
              accessibilityLabel="Keep me signed in"
              value={remember}
              onValueChange={setRemember}
              disabled={loading || cleaning}
              trackColor={{ true: colors.accent, false: colors.border }}
            />
          </View>
          {error && (
            <Label color={colors.danger} size={13} style={{ lineHeight: 20 }}>
              {error}
            </Label>
          )}
          <Button title="Sign in" loading={loading} disabled={cleaning} onPress={login} />
          <Pressable
            accessibilityRole="link"
            onPress={() => router.push('/(auth)/forgot-password')}
            style={{ alignItems: 'center', padding: 8 }}
          >
            <Label muted size={12}>
              Forgot your password?
            </Label>
          </Pressable>
        </Card>
        <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'center' }}>
          <LockKeyhole size={14} color={colors.muted} />
          <Label muted size={11}>
            Credentials are sent directly to your college ERP.
          </Label>
        </View>
        {renewal && (
          <Button
            title="Back to saved attendance"
            variant="secondary"
            onPress={() => router.replace('/(tabs)')}
          />
        )}
        <Label size={10} muted style={{ textAlign: 'center', marginTop: 16 }}>
          Designed & developed by Big Data Centre of Excellence
        </Label>
      </Screen>
    </KeyboardAvoidingView>
  );
}
