import { Platform } from 'react-native';

/**
 * Returns the correct API base URL depending on the runtime environment:
 * - Web (browser / Expo Web): always localhost
 * - Native (Expo Go / device): uses the LAN IP from .env
 */
export function getBaseUrl(): string {
  if (Platform.OS === 'web') {
    return 'http://localhost:8000';
  }
  return process.env.EXPO_PUBLIC_API_URL || 'http://10.121.69.138:8000';
}
