# البيئة والخدمات الخارجية

هذه الوثيقة تسمي المتغيرات فقط ولا تحتوي قيمًا.

| المتغير | الاستخدام |
|---|---|
| `DATABASE_URL` | اتصال MySQL/TiDB |
| `JWT_SECRET` | توقيع جلسة التطبيق |
| `VITE_APP_ID` | هوية Manus OAuth |
| `OAUTH_SERVER_URL` | خادم OAuth |
| `VITE_OAUTH_PORTAL_URL` | بوابة تسجيل الدخول |
| `PUBLIC_APP_ORIGIN` | أصل redirect العام الآمن |
| `OWNER_OPEN_ID` | هوية المالك في البيئة |
| `OWNER_NAME` | اسم المالك في البيئة |
| `ADMIN_EMAIL` | البريد المرتبط بدور المدير |
| `BUILT_IN_FORGE_API_URL` | Forge للخدمات الخادمية والخرائط والتخزين المساند |
| `BUILT_IN_FORGE_API_KEY` | مفتاح Forge الخادمي |
| `VITE_FRONTEND_FORGE_API_URL` | Forge proxy المستخدم من الخرائط في الواجهة |
| `VITE_FRONTEND_FORGE_API_KEY` | مفتاح/اعتماد الخرائط المستخدم من الواجهة؛ يحتاج تحققًا من قيوده |
| `NODE_ENV` | وضع التطوير أو الإنتاج |
| `PORT` | منفذ الخادم |

## الأمان

لا تُرفع `.env` أو `.env.*` أو `.project-config.json`. لا تُضمّن قيم المتغيرات في هذه الوثيقة. تم العثور على قيمة `VITE_FRONTEND_FORGE_API_KEY` في `.project-config.json` فقط ضمن الملفات الحالية المفحوصة، ولم تظهر القيمة الحالية في تاريخ Git المفحوص. لم يتم التحقق من صلاحيات المفتاح من لوحة Forge؛ يلزم أن يتحقق مالك الحساب من كونه مفتاحًا عامًا مقيدًا بالنطاقات والواجهات المطلوبة.

## خدمات Manus المؤقتة

يستمر المشروع مؤقتًا بالاعتماد على Manus OAuth، Manus Forge، Manus Storage/Storage Proxy، وبيئة الاستضافة الحالية. روابط الصور العامة موجودة على CDN خارجي تابع لـManus. لا تغيّر هذه الخدمات في مرحلة تجهيز المصدر.
