import { create } from 'zustand';
import type { Account } from '@/types/domain';

interface AuthState {
  status: 'booting' | 'signedOut' | 'signedIn';
  account: Account | null;
  renewalRequired: boolean;
  error: string | null;
}
export const useAuthStore = create<AuthState>(() => ({
  status: 'booting',
  account: null,
  renewalRequired: false,
  error: null,
}));
