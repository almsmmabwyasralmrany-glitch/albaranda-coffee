# قاعدة البيانات

## التقنية

MySQL/TiDB عبر `mysql2` وDrizzle ORM. الاتصال يقرأ من `DATABASE_URL` في `drizzle.config.ts` و`server/db.ts`.

## الجداول

`users`, `categories`, `product_sizes`, `product_extras`, `products`, `orders`, `order_items`, `order_status_history`, `bookings`, `booking_status_history`, `business_hours`, `site_settings`, `media_assets`.

يحتوي `users` على دور `user/admin`. الطلبات والحجوزات مرتبطة بالمستخدم اختياريًا وتستخدم مفاتيح idempotency، مع تاريخ لحالات الطلب والحجز. المنتجات ترتبط بالتصنيفات والوسائط، والإعدادات وساعات العمل تُدار من لوحة الإدارة.

## ترتيب الترحيلات

1. `drizzle/0000_outstanding_chat.sql`
2. `drizzle/0001_absent_mad_thinker.sql`
3. `drizzle/0002_broad_moon_knight.sql`
4. `drizzle/0003_aromatic_proudstar.sql`

المخطط المصدر هو `drizzle/schema.ts` والعلاقات في `drizzle/relations.ts`. ملفات SQL موجودة في جذر `drizzle`، بينما `drizzle/migrations` يحتوي `.gitkeep` فقط؛ يجب توثيق المسار النهائي قبل تشغيل بيئة مستقلة.

## بيانات التشغيل

لا يوجد seed مستقل موثق يعيد إنشاء المنتجات والتصنيفات والإعدادات وساعات العمل. بيانات الإنتاج والعملاء ليست ضمن GitHub ولا يجوز نقلها في مرحلة التصدير. اختبار الترحيلات يجب أن يستخدم قاعدة اختبار منفصلة.

لا تشغّل `pnpm db:push` على قاعدة الإنتاج دون موافقة وخطة احتياطية مستقلة.
