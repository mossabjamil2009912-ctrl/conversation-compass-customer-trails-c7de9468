# الاستعادة في حساب جديد
1. استورد المستودع، فعّل Lovable Cloud، طبّق الترحيلات في `supabase/migrations`.
2. البيانات: `bun scripts/import-data.mjs` (من `data/backup`)، والملفات: `bun scripts/import-storage.mjs` (من `data/storage`).
3. اربط GitHub API و n8n من بطاقات الربط.
4. أعد إدخال الأسرار (القيم ليست في المستودع): DASHBOARD_PASSWORD, FLOW_PIN, ENGINEER_ADDER_CODE, QUICKCONNECT_API_KEY, BOT_INGEST_SECRET, QUOTE_SESSION_SECRET.
5. مهام الجدولة: فحص رسائل SMS للدراسات كل دقيقة، والنسخ اليومي إلى GitHub.
6. ذاكرة المشروع: انسخ `.lovable/memory-export/` إلى ذاكرة المشروع، ثم اقرأ `docs/HANDOFF.md`.
7. طبّق أيضاً `supabase/migrations/0002_monitoring.sql` (جداول متابعة المحطات) وأعد إدخال مفاتيح SolisCloud، ثم شغّل `import-data.mjs` (يشمل جداول المراقبة).
8. لمتابعة العمل من نفس النقطة: اطلب من المساعد قراءة `docs/CONVERSATION_HISTORY.md` و`docs/HANDOFF.md` و`roadmap.md` و`AGENTS.md`.
