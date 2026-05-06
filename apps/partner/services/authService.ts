import { authStorage } from './authStorage';
import { getBaseUrl } from './baseUrl';

const BASE_URL = getBaseUrl();

export const sendOtp = async (phone: string) => {
  try {
    const res = await fetch(`${BASE_URL}/api/auth/send-otp/`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ phone })
    });
    return await res.json();
  } catch (e) {
    return { success: false, error: 'Network error' };
  }
};

export const verifyOtp = async (phone: string, otp: string) => {
  try {
    const payload = {
      phone: String(phone || "").trim(),
      otp: String(otp || "").trim(),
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
    return { success: false, error: data.error || "Invalid OTP" };
  } catch (e) {
    return { success: false, error: "Network error" };
  }
};
