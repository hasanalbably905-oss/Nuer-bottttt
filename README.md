# Nuer Bot — Community Edition

بوت إدارة مجتمع Discord باللغة العربية مبني باستخدام Node.js و discord.js v14.

## التشغيل

1. استخدم Node.js 20 أو أحدث.
2. ثبّت الحزم عبر `npm install`.
3. أضف متغيرات البيئة:
   - `DISCORD_TOKEN`: توكن البوت.
   - `CLIENT_ID`: Application ID من Discord Developer Portal.
   - `GUILD_ID`: اختياري؛ ضع Server ID لتسجيل الأوامر فوراً داخل سيرفر الاختبار. إذا لم تحدده، تُسجّل الأوامر بشكل عام وقد يستغرق ظهورها وقتاً.
4. شغّل `npm start`.

## أوامر البوت

- الإدارة: `/ban`, `/kick`, `/timeout`, `/warn`, `/warnings`, `/clear`
- القنوات: `/lock`, `/unlock`, `/slowmode`, `/say`, `/setup`
- المجتمع: `/ticket-panel`, `/ticket-close`, `/suggest`, `/poll`
- المعلومات: `/userinfo`, `/serverinfo`, `/avatar`
- المستويات: `/rank`, `/leaderboard`
- المساعدة: `/help`

أسماء أوامر Discord بالإنجليزية بسبب قيود أسماء أوامر Slash، لكن أوصافها ورسائل البوت بالعربية.

## الإعداد داخل السيرفر

استخدم الأمر `/setup` وحدد القنوات المطلوبة:
- welcome: قناة الترحيب.
- logs: قناة سجلات الإدارة.
- suggestions: قناة الاقتراحات.
- tickets: تصنيف قنوات التذاكر.

ثم استخدم `/ticket-panel` في قناة الدعم لإنشاء لوحة فتح التذاكر.

## صلاحيات و Intents

فعّل Server Members Intent و Message Content Intent من Discord Developer Portal.
امنح البوت صلاحيات View Channels, Send Messages, Embed Links, Read Message History, Manage Channels, Manage Messages, Moderate Members, Kick Members, Ban Members, Add Reactions.

## التخزين

يحفظ البوت إعدادات السيرفر والتحذيرات والمستويات والتذاكر في `data.json` محلياً. على الاستضافات ذات نظام الملفات المؤقت، قد تُفقد البيانات عند إعادة النشر أو إعادة إنشاء الخدمة؛ استخدم قرصاً دائماً أو قاعدة بيانات خارجية قبل الاعتماد عليه كسيرفر إنتاجي.
