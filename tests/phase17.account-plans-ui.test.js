const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = process.cwd();

test('ChangePasswordModal and SubscriptionPlansModal use authRecoveryApi and omit hardcoded final prices', () => {
  const pwdModal = fs.readFileSync(path.join(ROOT, 'src/components/auth/ChangePasswordModal.js'), 'utf8');
  const plansModal = fs.readFileSync(path.join(ROOT, 'src/components/hub/SubscriptionPlansModal.js'), 'utf8');
  const hubMe = fs.readFileSync(path.join(ROOT, 'src/components/hub/HubMeTab.js'), 'utf8');

  assert.ok(pwdModal.includes('changePassword'));
  assert.ok(pwdModal.includes("textAlign: 'right'"));

  assert.ok(plansModal.includes('validateCouponCode'));
  assert.ok(plansModal.includes("textAlign: 'right'"));
  assert.ok(plansModal.includes('يُحدَّد السعر النهائي عند الإطلاق'));
  assert.equal(/99\s*ج|299\s*ج|599\s*ج/.test(plansModal), false, 'Paid plans must not hardcode final prices');

  assert.ok(hubMe.includes('SubscriptionPlansModal'));
  assert.ok(hubMe.includes('ChangePasswordModal'));
  assert.ok(hubMe.includes('PasswordResetModal'));
});

test('Phase 17 new UI components keep all fontSize values >= 12px', () => {
  const files = [
    'src/components/auth/ChangePasswordModal.js',
    'src/components/hub/SubscriptionPlansModal.js',
  ];
  for (const rel of files) {
    const content = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    const matches = [...content.matchAll(/fontSize:\s*(\d+(?:\.\d+)?)/g)];
    for (const m of matches) {
      assert.ok(Number(m[1]) >= 12, `${rel} contains fontSize below 12px: ${m[1]}`);
    }
  }
});
