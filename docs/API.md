# REST API

Barcha `/api` endpointlar (login bundan mustasno) `Authorization: Bearer TOKEN` talab qiladi. Role va universitet/fakultet doirasi serverda tekshiriladi. JSON xatolar: `{message, fields?}`. Listlar: `{items,total,page,limit}`; limit 1–50.

| Usul | Endpoint |
|---|---|
| GET | `/health` |
| POST | `/api/auth/login` |
| GET | `/api/auth/me` |
| POST | `/api/auth/logout` |
| POST | `/api/auth/password` |
| GET | `/api/catalog` |
| GET | `/api/students` |
| POST | `/api/students` |
| GET | `/api/students/:id` |
| PATCH | `/api/students/:id` |
| DELETE | `/api/students/:id` |
| POST | `/api/students/:id/photo` |
| GET | `/api/students/:id/photo` |
| GET | `/api/violations` |
| POST | `/api/violations` |
| GET | `/api/violations/:id` |
| POST | `/api/violations/:id/review` |
| POST | `/api/violations/:id/challenges` |
| POST | `/api/violations/:id/evidence` |
| GET | `/api/evidence/:id` |
| GET | `/api/dashboard` |
| GET | `/api/reports` |
| GET | `/api/reports/export` |
| GET | `/api/notifications` |
| PATCH | `/api/notifications/:id/read` |
| GET | `/api/employees` |
| GET | `/api/employees/:id` |
| POST | `/api/employees` |
| PATCH | `/api/employees/:id` |
| GET | `/api/audit` |
| PATCH | `/api/settings` |
| POST | `/api/retention/purge` |

Katalog yaratish: `POST /api/admin/{faculties,departments,groups,rules}`; tahrirlash: `PATCH /api/admin/{kind}/:id`. Faqat SUPER_ADMIN.

## Muhim request formatlari

```json
{"login":"officer","password":"sizning-maxfiy-parolingiz"}
```

Student create/update: `firstName,lastName,middleName?,studentNumber,fieldOfStudy,year,facultyId,groupId,status`. Update to‘liq formni talab qiladi.

Violation create: `studentId,ruleId,occurredAt` (ISO-8601 offset bilan), `description` (10–5000 belgi). Status va reporter server tomonidan belgilanadi.

Review: `status` CONFIRMED/REJECTED/CORRECTED, `reason` (10–2000), `version` (joriy versiya). Faqat CORRECTED uchun `description` va/yoki `ruleId`. Noto‘g‘ri versiya 409; o‘z yozuvini tekshirish 403.

Upload: multipart form, bitta `file` (maks. 5 MB rasm). Maxfiy GET photo/evidence token talab qiladi.

Xodim: `name,email,username,roleId,facultyId` (null = universitet), `canUpload,active,password`. Patch uchun password ixtiyoriy. O‘z role/active maydonlarini o‘zgartirish taqiqlangan.

Reports: `/reports/export?format=csv` yoki `pdf`; faqat boshqaruvchilar; aggregate statistika.

Student search: `q,facultyId,groupId,year,page,limit`. Violation search: `studentId,status,page,limit`.

Retention: `POST /retention/purge`, body `{"confirmation":"MUDDATI_TUGAGANLARNI_OCHIRISH"}`. Faqat arxivlangan va retention muddati tugaganlar.

Catalog create: `{name,parentId?}` (departments uchun facultyId, groups uchun departmentId sifatida parentId). Patch `{name,active?}`; active faqat rules uchun.
