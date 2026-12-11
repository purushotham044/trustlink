// ============================================================
// TrustLink — Supabase Client
//
// Security rules:
//   - Only EXPO_PUBLIC_* vars are used here (safe for client)
//   - expo-secure-store is used for session persistence
//   - NEVER use elevated admin keys here
// ============================================================

import { Platform } from 'react-native';
import { createClient } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  throw new Error(
    '[TrustLink] Missing Supabase environment variables.\n' +
    'Copy .env.example to .env and fill in EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY.'
  );
}

// ── Secure Storage Adapter ───────────────────────────────────
// Supabase session tokens are stored in expo-secure-store (device keychain/keystore)
// on native platforms (chunked to avoid the 2048-byte SecureStore limit), and
// localStorage on web where expo-secure-store is unavailable.
const SECURE_STORE_CHUNK_SIZE = 1800;

const getChunkCountKey = (key: string) => `${key}__chunks`;
const getChunkKey = (key: string, index: number) => `${key}__chunk_${index}`;

async function removeChunkedNativeItem(key: string): Promise<void> {
  const countRaw = await SecureStore.getItemAsync(getChunkCountKey(key));
  if (countRaw) {
    const count = Number.parseInt(countRaw, 10);
    if (!Number.isNaN(count) && count > 0) {
      await Promise.all(
        Array.from({ length: count }, (_, idx) =>
          SecureStore.deleteItemAsync(getChunkKey(key, idx))
        )
      );
    }
    await SecureStore.deleteItemAsync(getChunkCountKey(key));
  }
  await SecureStore.deleteItemAsync(key);
}

const ExpoSecureStoreAdapter = {
  getItem: async (key: string): Promise<string | null> => {
    if (Platform.OS === 'web') {
      try {
        return typeof window !== 'undefined' ? window.localStorage.getItem(key) : null;
      } catch {
        return null;
      }
    }

    const countRaw = await SecureStore.getItemAsync(getChunkCountKey(key));
    if (countRaw) {
      const count = Number.parseInt(countRaw, 10);
      if (!Number.isNaN(count) && count > 0) {
        const chunks = await Promise.all(
          Array.from({ length: count }, (_, idx) =>
            SecureStore.getItemAsync(getChunkKey(key, idx))
          )
        );
        if (chunks.some((chunk) => chunk === null)) {
          return null;
        }
        return chunks.join('');
      }
    }

    return SecureStore.getItemAsync(key);
  },

  setItem: async (key: string, value: string): Promise<void> => {
    if (Platform.OS === 'web') {
      try {
        if (typeof window !== 'undefined') {
          window.localStorage.setItem(key, value);
        }
      } catch {
        // Ignore storage quota/private browsing errors on web
      }
      return;
    }

    await removeChunkedNativeItem(key);

    if (value.length <= SECURE_STORE_CHUNK_SIZE) {
      await SecureStore.setItemAsync(key, value);
      return;
    }

    const totalChunks = Math.ceil(value.length / SECURE_STORE_CHUNK_SIZE);
    for (let i = 0; i < totalChunks; i++) {
      const slice = value.slice(
        i * SECURE_STORE_CHUNK_SIZE,
        (i + 1) * SECURE_STORE_CHUNK_SIZE
      );
      await SecureStore.setItemAsync(getChunkKey(key, i), slice);
    }
    await SecureStore.setItemAsync(getChunkCountKey(key), String(totalChunks));
  },

  removeItem: async (key: string): Promise<void> => {
    if (Platform.OS === 'web') {
      try {
        if (typeof window !== 'undefined') {
          window.localStorage.removeItem(key);
        }
      } catch {
        // Ignore storage errors on web
      }
      return;
    }

    await removeChunkedNativeItem(key);
  },
};

// ── Supabase Client ──────────────────────────────────────────
export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  auth: {
    storage: ExpoSecureStoreAdapter,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: Platform.OS === 'web',
  },
});
