# Test va qabul sinovi

## Avtomatik testlar — Windows

Oddiy `npm test` faqat DB'siz birlik testlarini va DB testi skip holatini beradi. To‘liq integratsiya uchun alohida disposable baza yarating:

```powershell
docker compose exec db createdb -U qalqon qalqon_test
# .env dagi parolni oshkor qilmay URL'ni o‘qish:
$line = Get-Content backend/.env | Where-Object { $_ -like 'DATABASE_URL=*' }
$env:TEST_DATABASE_URL = ($line -replace '^DATABASE_URL=','') -replace '/qalqon\?', '/qalqon_test?'
$env:DATABASE_URL = $env:TEST_DATABASE_URL
& "D:\npm.cmd" run db:migrate -w backend
& "D:\npm.cmd" test
Remove-Item Env:DATABASE_URL
Remove-Item Env:TEST_DATABASE_URL
```

Testlar haqiqiy PostgreSQL bazasida vaqtinchalik ikki universitet yaratib so‘ng o‘z yozuvlarini o‘chiradi. Production URL bermang. Test jarayoni to‘xtab qolsa, disposable test bazasini qayta yarating.

Qamrov: login/401, role/403, universitet va fakultet IDOR, pagination/input chegarasi, student CRUD, photo type validation va private read, violation lifecycle, evidence authorization, version conflict, correction/rejected count, notifications, aggregate CSV/PDF, catalog mutations, employee credentials/revocation, password/logout, archive/purge, audit. Har bir asosiy endpointga integration request beriladi. Bu mustaqil pentest yoki yuklama testi o‘rnini bosmaydi.

## Ikki telefon bilan qabul sinovi

1. Android va iPhone build'lari bitta HTTPS backend'ga ulanganini tekshiring.
2. Bitta officer, boshqa telefonda reviewer hisobidan kiring.
3. Talabani qidiring, profil rasmini qo‘shing. Officer boshqaruv yozish endpointiga kira olmasin.
4. Officer yozuv yaratsin; reviewer ro‘yxatni yangilaganda pending chiqsin.
5. Dalilni ko‘ring; autentifikatsiyasiz to‘g‘ridan-to‘g‘ri URL 401 qaytarsin.
6. Reviewer tasdiqlasin; officer profilni yangilaganda 1 sariq, ikkinchi tasdiqlangan holatda 2 qizil.
7. E’tiroz, correction, reject'dan keyin hisoblar qayta to‘g‘ri hisoblanishini tekshiring.
8. Begona universitet/fakultet student va evidence ID'lari 404/403; list/reports'da ham ko‘rinmasin.
9. PDF/CSV share, rasm ruxsati rad etilishi, internet uzilishi, qayta urinish, loading, bo‘sh ro‘yxat, 401 va duplicate ID'ni tekshiring.
10. Sessiya tugashi, logout, parol o‘zgarishi, xodim deaktivatsiyasi barcha qurilmada keyingi so‘rovni bloklasin.
11. Arxivlangan talaba ko‘rinmasin; saqlash muddati tugamagan talaba purge bilan o‘chmasin.
12. Katta shrift, kichik ekran, Android back, iPhone safe-area, keyboard va fotosurat xotira sarfini tekshiring.

Har relizdan oldin `npm audit`, dependency yangilanishlari, Expo doctor, production TLS, DB minimal huquqlar, backup restore va tashkilotning qabul protokoli talab etiladi.
