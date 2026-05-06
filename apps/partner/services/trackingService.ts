/**
 * trackingService.ts
 *
 * Real-time partner location tracking using expo-location watchPositionAsync.
 *
 * Design:
 * - Singleton pattern: only one watcher runs at a time.
 * - watchPositionAsync fires on every significant location change.
 * - A 5-second throttle ensures API calls don't fire more often than needed.
 * - Automatic cleanup: stop() removes the watcher subscription.
 * - Graceful error handling: API failures don't crash the watcher.
 */

import { Platform } from 'react-native';
import { updateLocation } from './orderService';

// Only import expo-location on native (crashes on web)
let ExpoLocation: typeof import('expo-location') | null = null;
if (Platform.OS !== 'web') {
  ExpoLocation = require('expo-location');
}

type LocationSubscription = { remove: () => void };

type TrackingState = {
  orderId: number | null;
  subscription: LocationSubscription | null;
  lastSentAt: number;
  isSending: boolean;
};

const MIN_INTERVAL_MS = 5000; // 5 seconds between API calls

const state: TrackingState = {
  orderId: null,
  subscription: null,
  lastSentAt: 0,
  isSending: false,
};

// Callbacks the UI can subscribe to
type LocationCallback = (coords: { latitude: number; longitude: number }) => void;
type ErrorCallback = (error: string) => void;

let onLocationUpdate: LocationCallback | null = null;
let onError: ErrorCallback | null = null;

/**
 * Request foreground location permission.
 * Returns true if granted, false otherwise.
 */
export async function requestLocationPermission(): Promise<boolean> {
  if (!ExpoLocation) {
    // On web, pretend permission is granted so the flow isn't blocked
    return true;
  }

  const { status } = await ExpoLocation.requestForegroundPermissionsAsync();
  if (status !== 'granted') {
    onError?.('Location permission was denied');
    return false;
  }
  return true;
}

/**
 * Get the current position once (for initial send on "Start Journey").
 */
export async function getCurrentPosition(): Promise<{ latitude: number; longitude: number } | null> {
  if (!ExpoLocation) return null;

  try {
    const location = await ExpoLocation.getCurrentPositionAsync({
      accuracy: ExpoLocation.Accuracy.High,
    });
    return {
      latitude: location.coords.latitude,
      longitude: location.coords.longitude,
    };
  } catch (err) {
    console.error('[tracking] getCurrentPosition error:', err);
    return null;
  }
}

/**
 * Start continuous tracking for a given order.
 *
 * - Requests permission if not already granted.
 * - Sends an immediate first location.
 * - Starts watchPositionAsync with a 5-second throttled API send.
 * - If tracking is already running for a different order, stops the old one first.
 */
export async function startTracking(
  orderId: number,
  callbacks?: {
    onLocation?: LocationCallback;
    onError?: ErrorCallback;
  }
): Promise<boolean> {
  // Store callbacks
  if (callbacks?.onLocation) onLocationUpdate = callbacks.onLocation;
  if (callbacks?.onError) onError = callbacks.onError;

  // Stop any existing tracking
  if (state.subscription) {
    stopTracking();
  }

  if (!ExpoLocation) {
    onError?.('Location not available on this platform');
    return false;
  }

  // Request permission
  const granted = await requestLocationPermission();
  if (!granted) return false;

  state.orderId = orderId;
  state.lastSentAt = 0;
  state.isSending = false;

  // Send initial position immediately
  try {
    const initial = await getCurrentPosition();
    if (initial) {
      onLocationUpdate?.(initial);
      await sendLocationToBackend(orderId, initial.latitude, initial.longitude);
      state.lastSentAt = Date.now();
    }
  } catch (err) {
    console.warn('[tracking] Initial position send failed:', err);
  }

  // Start watcher
  try {
    const subscription = await ExpoLocation.watchPositionAsync(
      {
        accuracy: ExpoLocation.Accuracy.High,
        distanceInterval: 10,   // fire on 10m movement minimum
        timeInterval: 5000,     // or every 5 seconds
      },
      (location) => {
        const coords = {
          latitude: location.coords.latitude,
          longitude: location.coords.longitude,
        };

        // Always update the UI
        onLocationUpdate?.(coords);

        // Throttle API calls to once per MIN_INTERVAL_MS
        const now = Date.now();
        if (now - state.lastSentAt >= MIN_INTERVAL_MS && !state.isSending) {
          state.lastSentAt = now;
          sendLocationToBackend(orderId, coords.latitude, coords.longitude);
        }
      }
    );

    state.subscription = subscription;
    console.log(`[tracking] Started for order ${orderId}`);
    return true;
  } catch (err) {
    console.error('[tracking] watchPositionAsync failed:', err);
    onError?.('Failed to start location tracking');
    return false;
  }
}

/**
 * Stop tracking. Removes the watcher subscription and resets state.
 * Safe to call multiple times.
 */
export function stopTracking(): void {
  if (state.subscription) {
    state.subscription.remove();
    console.log(`[tracking] Stopped for order ${state.orderId}`);
  }
  state.subscription = null;
  state.orderId = null;
  state.lastSentAt = 0;
  state.isSending = false;
  onLocationUpdate = null;
  onError = null;
}

/**
 * Check if tracking is currently active.
 */
export function isTracking(): boolean {
  return state.subscription !== null;
}

/**
 * Get the current tracked order ID.
 */
export function getTrackedOrderId(): number | null {
  return state.orderId;
}

// ──────────────────────────────────────────────
// Internal: send location to backend with retry
// ──────────────────────────────────────────────

async function sendLocationToBackend(
  orderId: number,
  latitude: number,
  longitude: number,
  retries = 1
): Promise<void> {
  state.isSending = true;
  try {
    await updateLocation(orderId, latitude, longitude);
  } catch (err) {
    console.warn(`[tracking] API send failed (retries left: ${retries}):`, err);
    if (retries > 0) {
      // Retry once after 2 seconds
      setTimeout(() => {
        sendLocationToBackend(orderId, latitude, longitude, retries - 1);
      }, 2000);
    }
    // Don't rethrow — watcher must keep running even if API fails
  } finally {
    state.isSending = false;
  }
}
