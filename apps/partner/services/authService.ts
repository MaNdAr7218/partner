import { authStorage } from './authStorage';
import { getBaseUrl } from './baseUrl';

const BASE_URL = getBaseUrl();

/**
 * Mask a 10-digit phone number for display: 98******10
 */
export const maskPhoneNumber = (phone: string): string => {
    if (!phone || phone.length !== 10) return phone;
    return `${phone.substring(0, 2)}******${phone.substring(8)}`;
};

/**
 * Call backend to trigger OTP send (backend handles MSG91 or dev fallback)
 */
export const sendOtp = async (phone: string) => {
    try {
        const res = await fetch(`${BASE_URL}/api/auth/send-otp/`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ phone })
        });
        const data = await res.json();
        if (res.ok) {
            return { success: true, ...data };
        }
        return { success: false, error: data.error || 'Failed to send OTP' };
    } catch (e) {
        return { success: false, error: 'Network error. Check your connection.' };
    }
};

/**
 * Call backend to resend OTP (uses MSG91 retry or dev fallback)
 */
export const resendOtp = async (phone: string, retryType: 'text' | 'voice' = 'text') => {
    try {
        const res = await fetch(`${BASE_URL}/api/auth/resend-otp/`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ phone, retry_type: retryType })
        });
        const data = await res.json();
        if (res.ok) {
            return { success: true, ...data };
        }
        return { success: false, error: data.error || 'Failed to resend OTP' };
    } catch (e) {
        return { success: false, error: 'Network error. Check your connection.' };
    }
};

/**
 * Verify OTP with backend
 */
export const verifyOtp = async (phone: string, otp: string) => {
    try {
        const payload = {
            phone: String(phone || '').trim(),
            otp: String(otp || '').trim(),
            role: 'partner'
        };
        console.log("VERIFY OTP PAYLOAD:", payload);

        const res = await fetch(`${BASE_URL}/api/auth/verify-otp/`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const data = await res.json();

        if (res.ok && data.access_token) {
            await authStorage.setTokens(data.access_token, data.refresh_token);
            return { success: true, ...data };
        }
        return { success: false, error: data.error || 'Invalid OTP' };
    } catch (e) {
        return { success: false, error: 'Network error. Check your connection.' };
    }
};
