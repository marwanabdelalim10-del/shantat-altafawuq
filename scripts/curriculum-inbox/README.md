# صندوق تجهيز المادة العلمية (`curriculum-inbox`)

ضع هنا ملفات المادة العلمية بصيغة `.json` (مثل `sample.lesson-pack.json`) أو `.md` (وحدة بعنوان `#`، درس بعنوان `##`، ونقاط علمية بقائمة `-`).

## أوامر التشغيل

### 1) معاينة بدون أي رفع أو تكلفة (`dry-run`)
```bash
npm run seed:lessons -- --input scripts/curriculum-inbox --dry-run
```

### 2) تجهيز ورفع كل الدروس للـ 3 مودات (`هادي` / `مرح` / `حازم`)
> يتطلب وجود `SUPABASE_URL` و`SUPABASE_SERVICE_ROLE_KEY` (و`GEMINI_API_KEY` للشرح بالذكاء الاصطناعي) في `.env.local` محليًا.

```bash
npm run seed:lessons -- --input scripts/curriculum-inbox --modes calm,fun,strict
```

### 3) خيارات إضافية
- `--force`: إعادة توليد الدروس الموجودة مسبقًا.
- `--use-pilot`: استخدام الشرح المرجعي الحتمي بدون استدعاء Gemini.
- `--delay-ms 800`: مدة انتظار بين الدروس لحماية حدود الـ API.
