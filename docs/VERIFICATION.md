# Tekshiruv hisoboti — 2026-10-17

## Bajarildi

- npm dependencies o‘rnatildi, lockfile yetkazilgan.
- Prisma 6.19 schema generate o‘tdi; 344 qatorlik boshlang‘ich PostgreSQL migratsiyasi yaratildi.
- SQL migratsiya vaqtinchalik embedded PostgreSQL (PGlite) bazasida bajarildi.
- Backend va mobile `tsc --noEmit` tekshiruvidan o‘tdi.
- Backend TypeScript build muvaffaqiyatli.
- `expo install --check`: Dependencies are up to date.
- Android Hermes bundle va iOS Hermes bundle Expo export orqali muvaffaqiyatli yaratildi (1081/1085 modul). Bu native APK/IPA build emas.
- API testlari haqiqiy Prisma client va PostgreSQL wire-protocol orqali PGlite test bazasiga ulandi. Mock DB ishlatilmadi. Yakuniy test to‘plami: 7 integration scenario + 3 unit test, 10/10 o‘tdi. Warning, reject va self-review holatlari ham tekshirildi.

## Muhim chegaralar

- Native PostgreSQL 17 daemon bilan `prisma migrate deploy`, concurrency/load, DB TLS va backup restore ushbu muhitda tekshirilmagan. PGlite testi native server testi o‘rnini to‘liq bosmaydi.
- EAS cloud build, Android APK/AAB, iOS signing/TestFlight va real qurilma UI/qabul sinovi bajarilmagan.
- Mahalliy Windows eski loyiha fayllari berilmagani sababli reuse/compatibility tahlili bajarilmagan; yangi alohida monorepo berilgan.
- Production hosting, real sertifikat, tashkilot huquqiy asosi, app-store privacy shakllari, mustaqil pentest va minimal DB huquqlari operator tomonidan tekshiriladi.
- Dependency audit xavfsizlik ogohlantirishlari qaytardi, asosan Expo SDK 54/React Native/Prisma build toolchain tranzitiv paketlari. Yuklangan rasmga ishlov beradigan to‘g‘ridan-to‘g‘ri sharp paketi 0.35.5 ga yangilandi. Qolgan dependency findings'ni release gate sifatida baholang; audit toza deb da’vo qilinmaydi. Blind `npm audit fix --force` ishlatmang: u Expo mosligini buzishi mumkin. Server runtime image dev dependency'larni prune qiladi; production image SBOM/audit tekshiruvi baribir shart.

## Takrorlash

README va TESTING.md buyruqlarini native PostgreSQL test bazasida bajaring. `/api` route coverage integration test faylida ko‘rsatilgan. Testlar faqat to‘qima yozuvlardan foydalanadi. Ko‘p so‘rovli 7 integration scenario endpointlar va asosiy ruxsatlarni tekshiradi; bu barcha mumkin bo‘lgan hujumlar yoki UI xatolari qamrab olinganini anglatmaydi.

Audit dastlabki hisobot nusxasi: `dependency-audit-before-sharp.json` (sharp yangilanishidan oldingi natija; yakuniy toza audit deb talqin qilmang).
