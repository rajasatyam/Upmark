import { createMMKV, type MMKV } from 'react-native-mmkv';
import * as SecureStore from 'expo-secure-store';
import * as Crypto from 'expo-crypto';

export const preferencesStorage = createMMKV({
  id: 'upmark-preferences-v1',
  mode: 'multi-process',
});
let privateStorage: MMKV | null = null;
let pending: Promise<void> | null = null;
export function initializeStorage(): Promise<void> {
  if (privateStorage) return Promise.resolve();
  if (pending) return pending;
  pending = (async () => {
    let key = await SecureStore.getItemAsync('upmark.cache-key.v1');
    if (!key) {
      key = Array.from(await Crypto.getRandomBytesAsync(16), (value) =>
        value.toString(16).padStart(2, '0'),
      ).join('');
      await SecureStore.setItemAsync('upmark.cache-key.v1', key, {
        keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
      });
    }
    privateStorage = createMMKV({
      id: 'upmark-private-v1',
      encryptionKey: key,
      encryptionType: 'AES-256',
      recoveryStrategy: 'discard-on-error',
      mode: 'multi-process',
    });
  })().catch((error: unknown) => {
    pending = null;
    throw error;
  });
  return pending;
}
export function getPrivateStorage(): MMKV {
  if (!privateStorage) throw new Error('Encrypted storage has not initialized.');
  return privateStorage;
}
