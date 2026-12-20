// Client API helpers for OTP verification, password recovery/change, admin portal, referrals, and coupons.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { PUBLIC_APP_URL } from './appBackend';
import { getSecureItem, setSecureItem } from './secureStorage';

const API_URL = `${PUBLIC_APP_URL}/api/sync`;
const TOKEN_KEY = '@shantat_auth_token_v2';
const DEVICE_ID_KEY = '@shantat_device_id_v2';

async function readDeviceId() {
  try {
    let id = await AsyncStorage.getItem(DEVICE_ID_KEY);
    if (!id) {
      id = `dev_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
      await AsyncStorage.setItem(DEVICE_ID_KEY, id);
    }
    return id;
  } catch {
    return `dev_mem_${Math.random().toString(36).slice(2, 9)}`;
  }
}

async function postSync(action, payload = {}, useAuth = false) {
  try {
    const headers = { 'Content-Type': 'application/json' };
    if (useAuth) {
      const token = await getSecureItem(TOKEN_KEY);
      if (token) headers.Authorization = `Bearer ${token}`;
    }
    const res = await fetch(API_URL, {
      method: 'POST',
      headers,
      body: JSON.stringify({ action, ...payload }),
    });
    const data = await res.json();
    if (data?.token && useAuth) {
      await setSecureItem(TOKEN_KEY, data.token);
    }
    return { status: res.status, ...data };
  } catch {
    return { ok: false, error: 'تعذر الاتصال بالخادم، تحقق من الإنترنت.' };
  }
}

export function requestVerificationOtp({ identifier, channel = 'email' }) {
  return postSync('request_verification_otp', { identifier, channel }, true);
}

export function verifyContactOtp({ identifier, channel = 'email', code }) {
  return postSync('verify_contact_otp', { identifier, channel, code }, true);
}

export function requestPasswordReset({ identifier }) {
  return postSync('request_password_reset', { identifier }, false);
}

export function resetPassword({ identifier, code, newPassword }) {
  return postSync('reset_password', { identifier, code, newPassword }, false);
}

export function changePassword({ currentPassword, newPassword }) {
  return postSync('change_password', { currentPassword, newPassword }, true);
}

export async function adminPortalLogin({ identifier, password, code }) {
  const result = await postSync('admin_login', { identifier, password, code }, false);
  if (result?.ok && result?.token) {
    await setSecureItem(TOKEN_KEY, result.token);
  }
  return result;
}

export function fetchAdminUsageStats() {
  return postSync('admin_usage_stats', {}, true);
}

export function fetchReferralInfo() {
  return postSync('get_referral_info', {}, true);
}

export async function claimReferralCode({ referralCode }) {
  const deviceId = await readDeviceId();
  return postSync('claim_referral', { referralCode, deviceId }, true);
}

export function manageCoupons(payload) {
  return postSync('admin_coupons', payload, true);
}

export function validateCouponCode({ code, hasReferralDiscount = false }) {
  return postSync('validate_coupon', { code, hasReferralDiscount }, false);
}
