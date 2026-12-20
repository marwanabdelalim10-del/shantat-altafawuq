// Pluggable OTP delivery providers:
// - Email OTP: Resend REST API (active in V1 when RESEND_API_KEY is configured).
// - Phone OTP: Ready-to-wire SMS adapter stub gated behind FEATURE_FLAGS.ENABLE_PHONE_OTP.

const { isProductionEnv } = require('../cors');
const { FEATURE_FLAGS } = require('../../../src/config/featureFlags');

const DEFAULT_FROM_EMAIL = 'شنطة التفوق <noreply@shantat.app>';

function getPurposeCopy(purpose) {
  if (purpose === 'reset_password') {
    return {
      subject: 'رمز استعادة كلمة المرور — شنطة التفوق',
      heading: 'استعادة كلمة المرور',
      lead: 'استخدم الرمز التالي لإعادة تعيين كلمة المرور لحسابك. الرمز صالح لمدة 10 دقائق ويُستخدم مرة واحدة فقط.',
    };
  }
  if (purpose === 'verify_phone') {
    return {
      subject: 'رمز تأكيد رقم الهاتف — شنطة التفوق',
      heading: 'تأكيد رقم الهاتف',
      lead: 'رمز تأكيد رقم هاتفك صالح لمدة 10 دقائق ويُستخدم مرة واحدة فقط.',
    };
  }
  return {
    subject: 'رمز تأكيد البريد الإلكتروني — شنطة التفوق',
    heading: 'تأكيد بريدك الإلكتروني',
    lead: 'مرحبًا بك في شنطة التفوق! استخدم الرمز التالي لتفعيل حسابك. الرمز صالح لمدة 10 دقائق ويُستخدم مرة واحدة فقط.',
  };
}

function buildRtlEmailHtml({ heading, lead, code }) {
  return [
    '<div dir="rtl" style="font-family:Cairo,Arial,sans-serif;background:#F6F4FF;padding:24px;color:#1E1B4B">',
    '<div style="max-width:460px;margin:0 auto;background:#FFFFFF;border-radius:16px;padding:24px;border:1px solid #E5E0FA">',
    `<h2 style="margin:0 0 12px;color:#5B21B6">${heading}</h2>`,
    `<p style="margin:0 0 18px;line-height:1.7;font-size:15px">${lead}</p>`,
    `<div style="text-align:center;font-size:32px;font-weight:800;letter-spacing:8px;padding:14px;border-radius:12px;background:#F3E8FF;color:#4C1D95">${code}</div>`,
    '<p style="margin:18px 0 0;font-size:12px;color:#64748B">إذا لم تطلب هذا الرمز، يمكنك تجاهل هذه الرسالة بأمان ولن يتغير أي شيء في حسابك.</p>',
    '</div></div>',
  ].join('');
}

/**
 * Send an Arabic RTL verification or password-reset OTP via Resend REST API.
 * Never logs or returns the OTP code in production responses.
 * @param {{ to: string, code: string, purpose: string }} params
 * @returns {Promise<{ ok: boolean, delivery: string, error?: string }>}
 */
async function sendEmailOtp({ to, code, purpose = 'verify_email' }) {
  const apiKey = String(process.env.RESEND_API_KEY || '').trim();
  const from = String(process.env.OTP_FROM_EMAIL || DEFAULT_FROM_EMAIL).trim();

  if (!apiKey) {
    if (!isProductionEnv()) {
      return { ok: true, delivery: 'dev-stub' };
    }
    return { ok: false, delivery: 'unconfigured', error: 'خدمة إرسال البريد غير مهيأة بعد.' };
  }

  const copy = getPurposeCopy(purpose);
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [to],
        subject: copy.subject,
        html: buildRtlEmailHtml({ heading: copy.heading, lead: copy.lead, code }),
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!res.ok) {
      return { ok: false, delivery: 'resend-error', error: 'تعذر إرسال البريد حاليًا، حاول بعد قليل.' };
    }
    return { ok: true, delivery: 'resend' };
  } catch {
    return { ok: false, delivery: 'resend-timeout', error: 'تعذر الاتصال بخدمة البريد حاليًا.' };
  }
}

/**
 * Pluggable SMS OTP adapter (ready for future provider subscription such as Twilio/Infobip/VictoryLink).
 * Remains disabled until FEATURE_FLAGS.ENABLE_PHONE_OTP is enabled and SMS_PROVIDER / SMS_API_KEY are set.
 * @param {{ phone: string, code: string, purpose?: string }} params
 * @returns {Promise<{ ok: boolean, notEnabled?: boolean, delivery: string, error?: string }>}
 */
async function sendPhoneOtp({ phone }) {
  if (!FEATURE_FLAGS.ENABLE_PHONE_OTP) {
    return {
      ok: false,
      notEnabled: true,
      delivery: 'disabled',
      error: 'تأكيد رقم الهاتف غير مفعّل حاليًا — سيتم تفعيله قريبًا.',
    };
  }

  const provider = String(process.env.SMS_PROVIDER || '').trim().toLowerCase();
  const apiKey = String(process.env.SMS_API_KEY || '').trim();
  if (!provider || !apiKey || !phone) {
    return {
      ok: false,
      notEnabled: true,
      delivery: 'unconfigured',
      error: 'مزوّد رسائل SMS غير مهيأ بعد.',
    };
  }

  // Adapter hook ready for future SMS gateway integration (zero hardcoded vendor secrets).
  return {
    ok: false,
    notEnabled: true,
    delivery: `pending-adapter:${provider}`,
    error: 'جارٍ استكمال ربط مزوّد رسائل SMS.',
  };
}

module.exports = {
  sendEmailOtp,
  sendPhoneOtp,
};
