# قهوة البرندة — Al Baranda Coffee

مشروع Full-Stack لمقهى قهوة البرندة، مبني على Vite وواجهة HTML/CSS/JavaScript مضمّنة في `client/index.html`، مع بنية React/TypeScript محفوظة في `client/src`، وخادم Express وtRPC وقاعدة MySQL/TiDB عبر Drizzle.

## الحالة المعمارية المهمة

الواجهة العامة الحالية تُقدّم من `client/index.html` وفق إعداد Vite واختبارات الواجهة. وجود `client/src` محفوظ عمدًا ولا يعني أن تعديل React سيغيّر الواجهة العامة الحالية قبل حسم الربط المعماري. لوحة الإدارة الوظيفية موجودة في `server/admin.html` ويحميها الخادم عبر Manus OAuth ودور `admin`.

## المتطلبات

- Node.js متوافق مع خط الأساس المفحوص: `v22.23.4`.
- pnpm `10.4.1`.
- MySQL/TiDB مع متغير `DATABASE_URL`.
- متغيرات OAuth والجلسة وManus Forge الموثقة في `ENVIRONMENT.md`.
- خدمات Manus الحالية ما زالت مطلوبة للتشغيل الكامل.

## الأوامر المثبتة في package.json

```bash
pnpm install
pnpm run dev
pnpm run build
pnpm start
pnpm check
pnpm test
pnpm db:push
```

لا تُشغّل `pnpm db:push` على قاعدة إنتاج دون مراجعة مستقلة. بيانات العملاء وبيانات الإنتاج ليست ضمن هذا المصدر.

## ملاحظات الأمان

لا تُدرج `.project-config.json` أو ملفات `.env` أو قيم مفاتيح OAuth/Forge/قاعدة البيانات في GitHub. قيمة `VITE_FRONTEND_FORGE_API_KEY` تحتاج تحققًا من قيودها في لوحة Forge قبل اعتماد التصدير؛ الكود يستخدمها من واجهة الخرائط وقد تصل للمتصفح عند بناء مسار React.
