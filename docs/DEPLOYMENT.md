# Server, Android va iOS tarqatish

## Server

1. Universitet tasdiqlagan joylashuvda PostgreSQL va Linux server tanlang. Haqiqiy ma’lumotlardan oldin joylashuv va huquqiy asosni tekshiring.
2. PostgreSQL uchun alohida migratsiya egasi va cheklangan runtime rol yarating. Masofadagi PostgreSQL ulanishida sertifikat tekshiriladigan TLS ishlating. Prisma URL misoli: `postgresql://USER:PASSWORD@DB:5432/qalqon?sslmode=require&sslaccept=strict`; CA talablarini provayder hujjatiga moslang.
3. `backend/.env.production` yarating: `DATABASE_URL`, `PORT=4000`, `NODE_ENV=production`, `TRUST_PROXY=1`, `SESSION_HOURS=8`. Maxfiy faylni Git'ga qo‘shmang.
4. Loyiha root'ida Docker image quring: `docker build -t qalqon-api .`.
5. Alohida migratsiya credential bilan `npm run db:migrate -w backend` bajaring. Migratsiya versiyalarini tekshiring; `db push` bilan production sxemani boshqarmang.
6. Production uchun seed **ishlatmang**. `BOOTSTRAP_EMAIL`, `BOOTSTRAP_PASSWORD` (12+ belgili tasodifiy parol), `BOOTSTRAP_UNIVERSITY` ni xavfsiz environment'da berib `npm run db:bootstrap -w backend` bajaring. Keyin bootstrap parolini muhitdan olib tashlang. Birinchi administrator ilovada ikkinchi tekshiruvchi yaratadi.
7. DNS A/AAAA yozuvini serverga yo‘naltiring. `API_DOMAIN=api.sizning-domeningiz.uz` ni deployment environment'ga kiriting. `docker compose -f docs/compose.production.yml up -d --build` Caddy orqali TLS beradi. 4000 portni ochiq internetga chiqarmang. Faqat 80/443 proxy ochiq. `TRUST_PROXY=1` aynan bitta boshqariladigan proxy uchun.
8. `https://API_DOMAIN/health` va ikki universitet orasidagi ruxsat testlarini tekshiring. Backend jurnalida token, parol, talaba rasmi va so‘rov body'larini yozmang.

Bu versiya bir backend instance uchun in-memory IP rate limiter ishlatadi. Ko‘p instance yoki umumiy kirish tarmog‘i uchun markaziy rate-limit storage (masalan Redis), monitoring va credential-stuffing himoyasi qo‘shilmaguncha gorizontal masshtablashni yoqmang. Backend doimiy fayl diskini ishlatmaydi: rasmlar PostgreSQL ichida, shuning uchun backup'lar rasmlarni ham qamraydi.

## Expo EAS — Windows PowerShell

`mobile/app.json` dagi `android.package` va `ios.bundleIdentifier` hozir `uz.qalqon.university`. Birinchi do‘kon ro‘yxatidan oldin o‘zingizga tegishli noyob identifikatorni tanlang. Keyin uni o‘zgartirish yangi ilova sifatida ko‘rilishi mumkin.

```powershell
Set-Location "C:\Users\User\Desktop\qalqon-yangi\mobile"
$env:Path = "D:\;" + $env:Path
& "D:\npx.cmd" eas-cli login
& "D:\npx.cmd" eas-cli init
```

`eas init` haqiqiy Expo loyiha ID'sini app config'ga qo‘shadi; kodda soxta ID yo‘q. Expo dashboard'da development, preview va production environment'lari uchun `EXPO_PUBLIC_API_URL=https://api.SIZNING-DOMENINGIZ/api` kiriting. Bu URL ommaviy config; maxfiy API kalit yoki DB paroli emas. CLI orqali ham:

```powershell
& "D:\npx.cmd" eas-cli env:create --environment preview --name EXPO_PUBLIC_API_URL --value "https://api.SIZNING-DOMENINGIZ/api" --visibility plaintext
```

Xuddi shu environment variable'ni `development` va `production` uchun ham yarating. `.env` fayllari build arxiviga ishonchli uzatiladi deb hisoblamang.

```powershell
# Metro bilan ishlaydigan development build
& "D:\npx.cmd" eas-cli build --platform android --profile development
# Metro kerak bo‘lmagan o‘rnatiladigan Android APK
& "D:\npx.cmd" eas-cli build --platform android --profile preview
# Google Play uchun AAB
& "D:\npx.cmd" eas-cli build --platform android --profile production
# iOS production / TestFlight
& "D:\npx.cmd" eas-cli build --platform ios --profile production
& "D:\npx.cmd" eas-cli submit --platform ios --latest
```

Android APK'ni EAS build sahifasidan yuklab olib, ishonchli manbadan o‘rnatishga ruxsat bering. Har telefonda alohida xodim loginidan foydalaning. AAB to‘g‘ridan-to‘g‘ri o‘rnatilmaydi: Google Play orqali tarqatiladi. Google Play uchun developer hisobi kerak; oddiy APK tarqatish uchun Play hisobi shart emas. iOS real qurilma imzolash va TestFlight uchun Apple Developer Program, App Store Connect huquqlari va tegishli signing credential kerak. Windows'dan cloud EAS iOS build yaratish mumkin; mahalliy iOS build Mac/Xcode talab qiladi.

EAS build, Apple/Google hisoblari, hosting va domen xarajatlari alohida. Ular sizning hisobingizsiz ushbu ishda yaratilmagan. Store'ga yuborishdan oldin SDK 54 va joriy Apple/Google SDK talablari mosligini tekshirib, kerak bo‘lsa boshqariladigan Expo upgrade bajaring.

## Zaxira va tiklash

- PostgreSQL'ga encrypted backup va PITR sozlang; maxfiy saqlash kalitlari DB bilan bir joyda bo‘lmasin.
- `pg_dump -Fc` bilan backup oling, cheklangan ruxsatli shifrlangan saqlashga yuboring. Parolni buyruq argumentiga yozmang; himoyalangan `.pgpass`/secret manager ishlating.
- Izolyatsiyalangan bazaga `pg_restore --no-owner` bilan tiklab tekshiring: health, talaba/yozuv sonlari, yopiq rasmlar, ruxsatlar.
- Backup tiklangach sessiyalarni bekor qiling (`DELETE FROM sessions`) va oldin bajarilgan o‘chirishlar qayta qo‘llanganini tekshiring.
- RPO/RTO, backup muddati, o‘chirish talablari va davriy restore mashqi universitet tomonidan tasdiqlanadi.

Manbalar (2026-10-17 tekshirilgan): https://docs.expo.dev/versions/v54.0.0/ , https://docs.expo.dev/build/setup/ , https://docs.expo.dev/submit/android/ , https://docs.expo.dev/app-signing/apple-developer-program-roles-and-permissions/
