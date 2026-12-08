import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

// Uses OS Keychain / Keystore via expo-secure-store on native Android/iOS,
// with AsyncStorage fallback on Web.

const SECURE_KEY_RE = /[^a-zA-Z0-9._-]/g;

function toSecureKey(key) {
  return String(key || 'item').replace(SECURE_KEY_RE, '_');
}

export async function getSecureItem(key) {
  const safeKey = toSecureKey(key);
  try {
    if (Platform.OS !== 'web' && SecureStore?.getItemAsync) {
      return await SecureStore.getItemAsync(safeKey);
    }
    return await AsyncStorage.getItem(key);
  } catch {
    return null;
  }
}

export async function setSecureItem(key, value) {
  const safeKey = toSecureKey(key);
  try {
    if (Platform.OS !== 'web' && SecureStore?.setItemAsync) {
      if (value == null) await SecureStore.deleteItemAsync(safeKey);
      else await SecureStore.setItemAsync(safeKey, String(value));
      return;
    }
    if (value == null) await AsyncStorage.removeItem(key);
    else await AsyncStorage.setItem(key, String(value));
  } catch {
    // Fail gracefully if storage unavailable
  }
}

export async function deleteSecureItem(key) {
  return setSecureItem(key, null);
}
