# المعمارية
المشروع Full-Stack مبني على Vite وExpress وtRPC وDrizzle وMySQL/TiDB. يشغّل `server/_core/index.ts` الخادم، ويقدم OAuth وtRPC ورفع الإدارة وخدمة ملفات التخزين. التطوير يمر عبر Vite والإنتاج يخدم `dist/public` مع Express مجمع.
المخطط يتكون من 14 كيانًا في Drizzle والعلاقات الأساسية بين المستخدمين والمنتجات والطلبات والحجوزات، مع جداول الحالة والإعدادات وساعات العمل والوسائط. الواجهة العامة الحالية في `client/index.html` تحتوي HTML/CSS/JavaScript مضمّنة وروابط Manus CDN.
