import { authStorage } from './authStorage';
import { router } from 'expo-router';
import { Platform } from 'react-native';

// On web (browser), always use localhost — the env IP only works from a phone on LAN
const BASE_URL =
  Platform.OS === 'web'
    ? 'http://localhost:8000'
    : (process.env.EXPO_PUBLIC_API_URL || 'http://10.121.69.138:8000');


// Mutex to prevent multiple simultaneous refresh attempts
let isRefreshing = false;
let refreshPromise: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
    // If a refresh is already in flight, wait for it instead of firing another
    if (isRefreshing && refreshPromise) {
        return refreshPromise;
    }

    isRefreshing = true;
    refreshPromise = (async () => {
        try {
            const refreshToken = await authStorage.getRefreshToken();
            if (!refreshToken) {
                console.log('[apiClient] No refresh token found in storage');
                return null;
            }

            console.log('[apiClient] Attempting token refresh...');
            const response = await fetch(`${BASE_URL}/api/token/refresh/`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ refresh: refreshToken }),
            });

            if (response.ok) {
                const data = await response.json();
                const newAccessToken = data.access;
                const newRefreshToken = data.refresh || refreshToken;
                await authStorage.setTokens(newAccessToken, newRefreshToken);
                console.log('[apiClient] Token refreshed successfully');
                return newAccessToken;
            }

            console.log('[apiClient] Refresh endpoint returned', response.status);
            return null;
        } catch (error) {
            console.error('[apiClient] Error refreshing token:', error);
            return null;
        } finally {
            isRefreshing = false;
            refreshPromise = null;
        }
    })();

    return refreshPromise;
}

export const apiClient = async (
    endpoint: string,
    options: RequestInit = {},
    _isRetry: boolean = false
): Promise<any> => {
    let accessToken = await authStorage.getAccessToken();

    const headers = new Headers(options.headers || {});
    if (accessToken) {
        headers.set('Authorization', `Bearer ${accessToken}`);
    }

    // Default to JSON unless body is FormData
    if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
        headers.set('Content-Type', 'application/json');
    }

    const config: RequestInit = {
        ...options,
        headers,
    };

    let response = await fetch(`${BASE_URL}${endpoint}`, config);

    // On 401: refresh token and retry ONCE (only if this is not already a retry)
    if (response.status === 401 && !_isRetry) {
        console.log(`[apiClient] 401 on ${endpoint}, attempting refresh...`);
        const newToken = await refreshAccessToken();

        if (newToken) {
            // Retry the original request with fresh token (marked as retry)
            return apiClient(endpoint, options, true);
        } else {
            // Refresh failed — token is truly expired, force logout
            console.log('[apiClient] Refresh failed, clearing session');
            await authStorage.clearTokens();
            try {
                router.replace('/login');
            } catch (e) {
                // Router may not be ready during app init
            }
            throw new Error('Session expired. Please log in again.');
        }
    }

    // Parse response
    if (response.status === 204) {
        return null;
    }

    const text = await response.text();
    let data;
    try {
        data = text ? JSON.parse(text) : null;
    } catch (error) {
        console.error('[apiClient] Invalid JSON response:', text);
        data = null;
    }

    console.log("API STATUS:", response.status);
    console.log("API DATA:", data);

    if (!response.ok) {
        throw new Error(data?.error || data?.detail || `API error: ${response.status}`);
    }

    return data ?? text;
};
