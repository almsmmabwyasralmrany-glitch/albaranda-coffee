# بنية المشروع ومسارات التشغيل

## الواجهة العامة

يحدد `vite.config.ts` أن جذر Vite هو `client` وأن مخرج البناء هو `dist/public`. لذلك `client/index.html` هو نقطة دخول المصدر التي يقرأها Vite. الفحص الحالي يثبت أن الصفحة العامة مبنية داخل HTML/CSS/JavaScript مضمّن، ولا تحتوي على استيراد مباشر لـ`client/src/main.tsx`.

## بنية React المحفوظة

`client/src/main.tsx` ينشئ React root ويحمّل `App.tsx`، وتوجد صفحات ومكونات وhooks وعميل tRPC. هذه البنية محفوظة بالكامل في نسخة التصدير لأنها مصدر فعلي موجود في المشروع، حتى مع عدم ثبوت استخدامها في نقطة دخول الواجهة العامة الحالية.

## الخادم

`server/_core/index.ts` يشغل Express ويربط OAuth وtRPC وVite. في التطوير يستخدم Vite، وفي الإنتاج يقدّم `dist/public`. مسار `/admin` يتحقق من الجلسة والدور ثم يقرأ `server/admin.html`. الإجراءات الخلفية موجودة في `server/routers.ts`، وعمليات البيانات في `server/db.ts` و`server/admin-db.ts`.

## الخدمات

المصادقة عبر Manus OAuth. التخزين عبر Manus Storage و`/manus-storage/*`. الخرائط تستخدم Forge proxy وGoogle Maps. قاعدة البيانات MySQL/TiDB عبر Drizzle وmysql2. WhatsApp يُفتح عبر روابط `wa.me` ولا توجد بوابة دفع أو إرسال WhatsApp صامت مثبتة في المصدر.

## قواعد التطوير

لا تفترض أن تعديل React يغيّر الصفحة العامة قبل توحيد نقطة الدخول. لا تتجاوز حماية `adminProcedure` أو OAuth. لا تضع أسرارًا في الواجهة أو السجلات أو Git.
