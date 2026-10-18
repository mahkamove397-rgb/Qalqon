# Xavfsizlik va shaxsiy ma’lumotlar

## Amalga oshirilgan

- Ochiq ro‘yxatdan o‘tish yo‘q. Argon2id password hash; 256-bit tasodifiy sessiya, faqat xeshi serverda; server expiry/revocation. SecureStore telefon tokeni. Parol 12–128 belgi.
- Barcha student/violation/evidence/report so‘rovlari universitet va fakultet doirasida. Bosh administrator ham o‘z universitetidan chiqmaydi. Xodim ruxsatlari har so‘rovda DB'dan o‘qiladi.
- Universitet bo‘yicha composite foreign key'lar; guruh–fakultet mosligi API'da tekshiriladi. Unikal student ID universitet doirasida.
- Serverdagi role check, Zod strict input, body va pagination chegaralari. SQL parametrlangan. Login IP limiter, umumiy limiter, Helmet. Production HTTP rad qilinadi.
- Rasm 5 MB, dekodlangan tasvir 20M pikselgacha; sharp bilan qayta JPEG kodlash, EXIF olib tashlash; private DB saqlash; har faylni o‘qish auditda. Dalillar ko‘pi bilan 5 ta.
- Xodim o‘z yozuvini tekshira olmaydi. Optimistic version conflict. Tuzatish oldingi/yangi qiymat, sabab va tekshiruvchini saqlaydi. Reject/corrected warning'ga kirmaydi.
- Shaxsni ko‘rsatmaydigan agregat CSV/PDF hisobotlar; CSV formula escape. Maxfiy response'lar `Cache-Control: no-store`.
- Mutatsiya va uning auditi bir DB transaction'da. Auditni tahrirlash/o‘chirish endpointi yo‘q. Ma’lumot o‘qish ham audit qilinadi.
- Arxivlash yumshoq o‘chirish; tasdiqlangan retention muddati tugagach alohida super admin amali student, photo, violations, evidence, revisions/challenges'ni cascade o‘chiradi. Audit shaxs ismini emas, opaque ID'ni saqlaydi. Auditning alohida saqlash muddati va tashqi arxiv universitet siyosatida belgilanadi; joriy purge audit yozuvlarini o‘chirmaydi.

## Ishga tushirishdan oldingi majburiy tekshiruvlar

- Runtime DB role sxema egasi bo‘lmasin. Audit jadvalida UPDATE/DELETE/TRUNCATE'ni runtime roldan olib tashlang. Migratsiya roli alohida. DB owner hamma narsani o‘zgartira oladi; bu kriptografik yoki tashqi WORM audit emas.
- TLS sertifikat tekshiruvi, shifrlangan DB/backup disk, private DB tarmoq, secrets rotation, administrator uchun tashkilotning MFA/SSO talabi, qurilma PIN va masofaviy bloklash siyosati.
- Hozir MFA/SSO, push, offline write queue, real-time socket mavjud emas. Password login mavjud. Tashkilot MFA talab qilsa, production'dan oldin integratsiya qilish kerak.
- Single-instance rate-limit store. Bir nechta API instance uchun umumiy store/edge limit talab etiladi.
- Hisobot ulashilgach nusxa qurilmadan tashqariga chiqadi; eksport ruxsatlari va qabul qiluvchi nazorati siyosatda belgilanadi. Ilova cache faylini share oynasi yopilgach o‘chiradi.
- Asosiy listlar pagination; profile revisions va kataloglar hozir bounded tashkilot foydalanishi uchun to‘liq yuklanadi. Juda katta universitetda profiling, katalog pagination, PostgreSQL query plan va capacity test kerak.
- Joriy versiyada fakultet doirasi bitta fakultet yoki butun universitet; murakkab ko‘p-fakultet grant modeli yo‘q.
- Sessiya yaroqsiz yoki startup network tekshiruvi muvaffaqiyatsiz bo‘lsa login qayta talab etiladi; offline shaxsiy ma’lumotlar saqlanmaydi.
- Talaba tahrirlari uchun audit o‘zgargan maydon nomlarini saqlaydi; disciplinary revision esa eski/yangi matnni saqlaydi. Eski matn ham shaxsiy ma’lumot hisoblanadi va student purge bilan o‘chiriladi.

## O‘zbekiston bo‘yicha

Huquqiy muvofiqlik sertifikati berilmaydi. Operator universitet yuristi bilan qonuniy asos, ma’lumot subyekti huquqlari, maqsad, kirish vakolatlari, saqlash muddati, murojaat/e’tiroz tartibi, bazani ro‘yxatga olish talabi va transchegaraviy uzatishni baholashi kerak. Yuqori darajadagi tavsiya: universitet tasdiqlagan mahalliy hostingdan boshlang; fotosurat biometrik ma’lumot sifatida qo‘llanadimi, alohida tekshiring. Ilova yuzni tanish yoki biometrik identifikatsiya qilmaydi.

2026-yilgi amaldagi tahrirni tekshiring: eski 2021-yilgi 27¹-modda matnini joriy qonun deb avtomatik qabul qilmang. LexUZ'ning 2026-09-12 holatidagi matni biometrik/genetik hamda ayrim telekommunikatsiya ma’lumotlari uchun hududiy saqlash talablarini va boshqa ma’lumotlar uchun xorijda ishlov berish shartlarini alohida sanaydi. Hosting tanlovini shu va boshqa tegishli moddalar asosida malakali yurist tasdiqlasin.

Manba: https://lex.uz/mact/-4396419?ONDATE=12.09.2026+02 (2026-10-17 ko‘rilgan). Yetkazib berishda haqiqiy talaba ma’lumotlari ishlatilmagan.
