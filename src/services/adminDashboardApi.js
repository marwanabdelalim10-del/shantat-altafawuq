// Authenticated client API wrappers for the Admin Dashboard Pro (CRM, subscriptions,
// student password reset, coupons, AI/TTS usage, and canonical Tutor lesson curation).

import { PUBLIC_APP_URL } from './appBackend';
import { getSecureItem } from './secureStorage';

const SYNC_URL = `${PUBLIC_APP_URL}/api/sync`;
const TUTOR_URL = `${PUBLIC_APP_URL}/api/tutor`;
const TOKEN_KEY = '@shantat_auth_token_v2';

async function postAuthed(url, payload = {}) {
  try {
    const token = await getSecureItem(TOKEN_KEY);
    const headers = { 'Content-Type': 'application/json' };
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    return { status: res.status, ...data };
  } catch {
    return { ok: false, error: 'تعذر الاتصال بالخادم، تحقق من الاتصال بالإنترنت.' };
  }
}

export function fetchAdminDashboardStats() {
  return postAuthed(SYNC_URL, { action: 'admin_usage_stats' });
}

export function fetchAdminStudents(filters = {}) {
  return postAuthed(SYNC_URL, { action: 'admin_list_students', ...filters });
}

export function fetchAdminStudentProfile(identifier) {
  return postAuthed(SYNC_URL, { action: 'admin_get_student', identifier });
}

export function updateAdminStudent(payload) {
  return postAuthed(SYNC_URL, { action: 'admin_update_student', ...payload });
}

export function resetStudentPasswordByAdmin({ identifier, newPassword }) {
  return postAuthed(SYNC_URL, {
    action: 'admin_reset_student_password',
    identifier,
    newPassword,
  });
}

export function revokeStudentSessionsByAdmin(identifier) {
  return postAuthed(SYNC_URL, { action: 'admin_revoke_student_sessions', identifier });
}

export function manageAdminCoupons(payload) {
  return postAuthed(SYNC_URL, { action: 'admin_coupons', ...payload });
}

export function listTutorLessonsAdmin(limit = 60) {
  return postAuthed(TUTOR_URL, { mode: 'admin_list', limit });
}

export function saveTutorLessonAdmin(payload) {
  return postAuthed(TUTOR_URL, { mode: 'admin_save', ...payload });
}

export function deleteTutorLessonAdmin(lessonKey) {
  return postAuthed(TUTOR_URL, { mode: 'admin_delete', lessonKey });
}
