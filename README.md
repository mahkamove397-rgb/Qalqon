# QALQON — Android va iOS uchun universitet xavfsizligi

**Holat:** ishlaydigan manba kodi va testlar taqdim etilgan; ishlab chiqarish muhiti, real telefon, EAS imzolash va universitet siyosati bo‘yicha qabul sinovi alohida bajarilishi kerak. Tekshiruv natijalari: `docs/VERIFICATION.md`.

Bu loyiha eski `C:\Users\User\Desktop\qalqon` papkangizni o‘zgartirmaydi. ZIP'ni yangi `qalqon-yangi` papkasiga oching. Eski Expo fayllari bu sessiyada berilmagani uchun ularning mosligi tekshirilmadi.

## Arxitektura

- `mobile/`: Expo SDK 54, React Native 0.81, React 19.1, TypeScript, Expo Router.
- `backend/`: Express REST API, TypeScript, Zod, Argon2id, Prisma 6.
- `backend/prisma/`: PostgreSQL sxemasi, migratsiya, bo‘sh production hisobini yaratish, to‘qima seed.
- `backend/tests/`: birlik va haqiqiy PostgreSQL bilan integratsiya testlari.
- `docs/`: API, joylashtirish, xavfsizlik, sinov yo‘riqnomalari.
- `scripts/setup.ps1`: mahalliy parollarni tasodifiy yaratadi; mavjud `.env` ni almashtirmaydi.

Telefon → HTTPS API → PostgreSQL. Telefon ichida DB paroli yo‘q. Suratlar sanitizatsiya qilinib, yopiq PostgreSQL `bytea` ustunlarida saqlanadi; hech qanday ochiq rasm URL'i yo‘q. Har bir token serverda SHA-256 xeshi sifatida saqlanadi; telefon tokenni SecureStore'da saqlaydi. Sessiya 8 soat (sozlanadi, 1–24 soat). Chiqish, parol/ruxsat o‘zgarishi sessiyani serverda bekor qiladi.

## 1. Windows: birinchi ishga tushirish

Kerak: Node 22 LTS (kamida 22.13), Docker Desktop (WSL2 va Linux containers), VS Code. SDK 54 uchun development build ishlating; hozirgi Expo Go eski SDK'ni qabul qilmasligi mumkin.

ZIP'ni `C:\Users\User\Desktop\qalqon-yangi` ga oching. `package.json` shu papkaning ichida bo‘lsin. PowerShell:

```powershell
Set-Location "C:\Users\User\Desktop\qalqon-yangi"
$env:Path = "D:\;" + $env:Path
& "D:\node.exe" --version
& "D:\npm.cmd" ci
.\scripts\setup.ps1
docker compose up -d db
& "D:\npm.cmd" run db:generate -w backend
& "D:\npm.cmd" run db:migrate -w backend
```

PowerShell skript siyosati bloklasa, skriptni o‘qib tekshirgach, faqat shu jarayon uchun `powershell -ExecutionPolicy Bypass -File .\scripts\setup.ps1` ishlating. Tashkilotning majburiy siyosatini chetlab o‘tmang.

Faqat to‘qima ma’lumotli lokal sinov bazasi uchun:

```powershell
$secret = Read-Host "Sinov hisoblari uchun kamida 12 belgili parol" -AsSecureString
$env:SEED_PASSWORD = [System.Net.NetworkCredential]::new('', $secret).Password
& "D:\npm.cmd" run db:seed -w backend
Remove-Item Env:SEED_PASSWORD
& "D:\npm.cmd" run api
```

Loginlar: `admin` (bosh administrator), `reviewer` (tekshiruvchi), `officer` (xavfsizlik). Parol — siz hozir kiritgan parol. Tayyor standart parol kodga yozilmagan. Seed takroran bajarilsa mavjud hisoblarning paroli almashtirilmaydi.

Alohida terminal:

```powershell
Invoke-RestMethod "http://localhost:4000/health"
```

## 2. Telefonni ulash

Yangi terminalda:

```powershell
Set-Location "C:\Users\User\Desktop\qalqon-yangi"
$env:Path = "D:\;" + $env:Path
Copy-Item .\mobile\.env.example .\mobile\.env
ipconfig
```

`mobile/.env` ichidagi `EXPO_PUBLIC_API_URL` qiymatini kompyuteringizning LAN IPv4 manziliga o‘zgartiring, masalan `http://192.168.1.10:4000/api`. Telefon uchun `localhost` ishlatmang. Telefon va kompyuter bir Wi-Fi'da bo‘lsin. Windows Firewall'da faqat ishonchli Private tarmoq uchun Node/4000 portiga ruxsat bering. Mobil `.env` ichida faqat ommaviy API manzili bo‘ladi.

```powershell
Set-Location .\mobile
& "D:\npx.cmd" expo start --dev-client
```

QR kod **QALQON development build** bilan ochiladi. Development build hali o‘rnatilmagan bo‘lsa, `docs/DEPLOYMENT.md` dagi EAS yo‘lini bajaring. Joriy Expo Go mos bo‘lmasa, kodni o‘chirish kerak emas. Android SDK/JDK sozlangan kompyuterda `npx expo run:android` orqali mahalliy development build ham yaratiladi. iPhone'da HTTP odatda bloklanadi; HTTPS server yoki ishonchli HTTPS tunnel talab etiladi. EAS build konfiguratsiyasi barcha cloud build'larda HTTPS manzilini majburiy tekshiradi.

API va Expo serverlar alohida ishlaydi. `expo start --tunnel` faqat Metro'ga tunnel beradi; backend'ni internetga chiqarmaydi. Barcha qurilmalar uchun doimiy ish rejimida bir xil HTTPS backend ishlatiladi.

## 3. Asosiy foydalanish

1. `officer` bilan kiring → talabani toping → qoidabuzarlik yozing → ixtiyoriy dalil yuklang.
2. `reviewer` bilan boshqa qurilmada yoki qayta kirib → Yozuvlar → Kutilmoqda → tekshiring.
3. Bitta tasdiqlangan yozuv sariq, ikki va undan ko‘p qizil. Rad etilgan va tuzatilgan yozuvlar hisoblanmaydi. Tuzatish eski/yangi qiymatlar va sababni saqlaydi; qayta tasdiqlash alohida amal.
4. O‘zingiz kiritgan yozuvni o‘zingiz tasdiqlay olmaysiz. Seed ikkita boshqaruvchi hisob beradi.
5. `admin` → Hisobim → Boshqaruv: xodimlar, fakultetlar, kafedralar, guruhlar, qoidalar, audit.
6. Sozlamalar: parol, universitet nomi, arxiv saqlash muddati va muddati tugagan arxivlarni doimiy o‘chirish.

Bosh administrator faqat o‘z universitetini boshqaradi. Boshqa universitetni dastlabki sozlash alohida bootstrap orqali qilinadi. Xodimga bitta fakultet yoki universitet bo‘yicha ruxsat beriladi. Universitetlararo kirish yo‘q. Sinxronlash ekran ochilganda va pastga tortib yangilaganda bajariladi; push va offline yozish bu versiyaga kiritilmagan. Bildirishnomalar serverdagi haqiqiy ilova ichidagi bildirishnomalardir.

## 4. Testlar

```powershell
& "D:\npm.cmd" run typecheck
& "D:\npm.cmd" run build
& "D:\npm.cmd" test
```

Oddiy `npm test` birlik testlarini bajaradi; `TEST_DATABASE_URL` berilmasa DB testlari **skip** bo‘ladi, bu ularning o‘tganini anglatmaydi. To‘liq API testlari uchun `docs/TESTING.md`.

## Chegaralar

Bu ZIP APK/AAB/IPA emas. Qurilmada ochish uchun Expo development build yoki EAS APK kerak. Production tayyorligi, qonuniy muvofiqlik, app-store tasdig‘i yoki mustaqil pentest bajarilgani da’vo qilinmaydi. Haqiqiy ma’lumotlardan oldin `docs/SECURITY.md` va deployment tekshiruvlarini bajaring.
