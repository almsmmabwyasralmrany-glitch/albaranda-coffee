# مصفوفة استبدال الخدمات
| الاعتماد | الموضع | البديل | الاختبار |
|---|---|---|---|
| Manus OAuth | `server/_core/oauth.ts`, `sdk.ts` | OIDC/Auth.js/Keycloak | state/nonce/cookie/redirect/role |
| Manus Forge | `server/_core/*` | API داخلي أو مزود متوافق | فصل مفاتيح الخادم عن العميل |
| Manus Storage/S3 proxy | `server/storage.ts`, `storageProxy.ts` | S3/MinIO + signed URLs | bucket/cache/migration |
| Manus CDN | `client/index.html` | CDN مملوك | حقوق الأصول و404 |
| Google Maps proxy | `server/_core/map.ts` | Maps بقيود نطاق أو OSM | key/quota/CSP |
| WhatsApp | الواجهة | wa.me أو Business API | الترميز/fallback |
| MySQL/TiDB | Drizzle | MySQL 8.4 مُدار | UTC/collation/restore |
