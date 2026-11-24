# قائمة التصدير المقترحة

هذه قائمة مراجعة لنسخة GitHub النظيفة، وليست عملية حذف أو رفع.

## يُسمح بتصديره

- `client/index.html`
- `client/src/` بالكامل
- `client/public/` بعد مراجعة ملفات Manus الخاصة
- `server/` بالكامل، بما فيه `server/admin.html`
- `shared/`
- `drizzle/schema.ts`, `drizzle/relations.ts`, ملفات SQL الأربعة و`drizzle/meta/`
- `package.json`, `pnpm-lock.yaml`, `patches/`
- `vite.config.ts`, `tsconfig.json`, `vitest.config.ts`, `drizzle.config.ts`, `components.json`
- اختبارات `server/`
- الوثائق الفنية الست الموجودة في هذه النسخة
- الوثائق الفنية الحالية المفيدة بعد مراجعتها

## يُستبعد من التصدير دون حذف الأصل

- `node_modules/`: اعتماديات قابلة لإعادة التثبيت.
- `dist/`: مخرجات بناء قابلة لإعادة التوليد.
- `.manus-logs/`: سجلات مؤقتة.
- `.project-config.json`: إعدادات داخلية وقيم تشغيلية حساسة.
- `.env` و`.env.*` وأي مفاتيح أو رموز.
- `index.html` الجذري و`handoff/index.html`: معاينتان قديمتان متطابقتان.
- `qahwa-albranda-handoff.zip`: أرشيف تسليم قديم، يُحفظ منفصلًا حتى انتهاء المراجعة.

لا تُنقل الخطوط أو الشعار إلى GitHub قبل التحقق من الترخيص. لا تُنقل بيانات الإنتاج أو العملاء.
