import { Redirect } from 'expo-router';
import { useAuthStore } from '@/stores/auth';
export default function Index() {
  const status = useAuthStore((state) => state.status);
  return <Redirect href={status === 'signedIn' ? '/(tabs)' : '/(auth)/login'} />;
}
