import {beforeAll,afterAll,describe,it,expect} from 'vitest';
import request from 'supertest';
import argon2 from 'argon2';
import sharp from 'sharp';
import {randomUUID} from 'node:crypto';
import {app} from '../src/app.js';
import {db} from '../src/db.js';
// Use a dedicated disposable PostgreSQL database. Never set TEST_DATABASE_URL to production.
const suite=process.env.TEST_DATABASE_URL?describe:describe.skip;
suite('API: PostgreSQL integratsiya',()=>{
 const prefix=randomUUID().slice(0,8);const pass='Test-Only-Password-'+prefix;
 let tenant:string,otherTenant:string,faculty:string,otherFaculty:string,group:string,rule:string,student:string,foreignStudent:string,restrictedStudent:string,violation:string;
 let superToken:string,adminToken:string,officerToken:string,scopedToken:string,otherToken:string,officerId:string,photo:Buffer;
 const auth=(token:string)=>({Authorization:'Bearer '+token});
 const studentData=()=>({firstName:'To‘qima',lastName:'Sinov',studentNumber:prefix+'-student',fieldOfStudy:'Sinov',year:1,facultyId:faculty,groupId:group,status:'ACTIVE' as const});
 beforeAll(async()=>{
 process.env.DATABASE_URL=process.env.TEST_DATABASE_URL;
 const pw=await argon2.hash(pass);photo=await sharp({create:{width:8,height:8,channels:3,background:'#123456'}}).jpeg().toBuffer();
 for(const id of ['SUPER_ADMIN','ADMIN','OFFICER'] as const)await db.role.upsert({where:{id},create:{id},update:{}});
 tenant=(await db.university.create({data:{name:prefix}})).id;otherTenant=(await db.university.create({data:{name:prefix+'other'}})).id;
 faculty=(await db.faculty.create({data:{universityId:tenant,name:'A'}})).id;otherFaculty=(await db.faculty.create({data:{universityId:tenant,name:'B'}})).id;
 const dep=await db.department.create({data:{universityId:tenant,facultyId:faculty,name:'D'}});group=(await db.academicGroup.create({data:{universityId:tenant,departmentId:dep.id,name:'G'}})).id;
 const dep2=await db.department.create({data:{universityId:tenant,facultyId:otherFaculty,name:'D2'}});const grp2=await db.academicGroup.create({data:{universityId:tenant,departmentId:dep2.id,name:'G2'}});
 restrictedStudent=(await db.student.create({data:{...studentData(),universityId:tenant,facultyId:otherFaculty,groupId:grp2.id,studentNumber:prefix+'restricted'}})).id;
 const of=await db.faculty.create({data:{universityId:otherTenant,name:'F'}});const od=await db.department.create({data:{universityId:otherTenant,facultyId:of.id,name:'D'}});const og=await db.academicGroup.create({data:{universityId:otherTenant,departmentId:od.id,name:'G'}});
 foreignStudent=(await db.student.create({data:{...studentData(),universityId:otherTenant,facultyId:of.id,groupId:og.id,studentNumber:prefix+'foreign'}})).id;
 rule=(await db.universityRule.create({data:{universityId:tenant,title:'Sinov qoidasi'}})).id;
 async function account(name:string,roleId:'SUPER_ADMIN'|'ADMIN'|'OFFICER',universityId=tenant,facultyId:string|null=null){const u=await db.user.create({data:{universityId,facultyId,roleId,name,email:prefix+name+'@example.invalid',username:prefix+name,passwordHash:pw,canUpload:true}});const r=await request(app).post('/api/auth/login').send({login:u.username,password:pass});expect(r.status).toBe(200);return {id:u.id,token:r.body.token};}
 superToken=(await account('super','SUPER_ADMIN')).token;adminToken=(await account('admin','ADMIN')).token;const officer=await account('officer','OFFICER');officerToken=officer.token;officerId=officer.id;scopedToken=(await account('scoped','ADMIN',tenant,faculty)).token;otherToken=(await account('other','SUPER_ADMIN',otherTenant)).token;
 },60000);
 afterAll(async()=>{
 const where={universityId:{in:[tenant,otherTenant].filter(Boolean)}};
 if(!where.universityId.in.length)return;
 await db.auditLog.deleteMany({where});await db.student.deleteMany({where});await db.user.deleteMany({where});await db.universityRule.deleteMany({where});await db.academicGroup.deleteMany({where});await db.department.deleteMany({where});await db.faculty.deleteMany({where});await db.university.deleteMany({where:{id:where.universityId}});await db.$disconnect();
 });
 it('ochiq API, noto‘g‘ri login, officer yozish taqiqi',async()=>{
 expect((await request(app).get('/health')).status).toBe(200);
 expect((await request(app).get('/api/students')).status).toBe(401);
 expect((await request(app).post('/api/auth/login').send({login:prefix+'officer',password:'wrong'})).status).toBe(401);
 expect((await request(app).post('/api/students').set(auth(officerToken)).send(studentData())).status).toBe(403);
 });
 it('talaba CRUD va universitet/fakultet ajratilishi',async()=>{
 const r=await request(app).post('/api/students').set(auth(adminToken)).send(studentData());expect(r.status).toBe(201);student=r.body.id;
 expect((await request(app).get('/api/students/'+student).set(auth(otherToken))).status).toBe(404);
 expect((await request(app).get('/api/students/'+foreignStudent).set(auth(superToken))).status).toBe(404);
 expect((await request(app).get('/api/students/'+restrictedStudent).set(auth(scopedToken))).status).toBe(404);
 expect((await request(app).get('/api/students?facultyId='+otherFaculty).set(auth(scopedToken))).status).toBe(403);
 expect((await request(app).post('/api/students').set(auth(adminToken)).send({...studentData(),studentNumber:'mismatch',facultyId:otherFaculty})).status).toBe(400);
 expect((await request(app).patch('/api/students/'+student).set(auth(adminToken)).send({...studentData(),middleName:'Sinov'})).status).toBe(200);
 const list=await request(app).get('/api/students?limit=1&q='+prefix).set(auth(adminToken));expect(list.body.items.length).toBe(1);
 expect((await request(app).get('/api/students?limit=10000').set(auth(adminToken))).status).toBe(400);
 });
 it('suratlar yopiq, rasm bo‘lmagan fayllar rad etiladi',async()=>{
 expect((await request(app).post('/api/students/'+student+'/photo').set(auth(adminToken)).attach('file',photo,'a.jpg')).status).toBe(204);
 expect((await request(app).get('/api/students/'+student+'/photo').set(auth(officerToken))).status).toBe(200);
 expect((await request(app).get('/api/students/'+student+'/photo').set(auth(otherToken))).status).toBe(404);
 expect((await request(app).post('/api/students/'+student+'/photo').set(auth(adminToken)).attach('file',Buffer.from('<script>bad</script>'),'a.jpg')).status).toBe(400);
 });
 it('qayd, dalil, tekshirish va tuzatish hayot sikli',async()=>{
 const r=await request(app).post('/api/violations').set(auth(officerToken)).send({studentId:student,ruleId:rule,occurredAt:new Date().toISOString(),description:'Faqat to‘qima sinov hodisasi'});expect(r.status).toBe(201);violation=r.body.id;
 const e=await request(app).post('/api/violations/'+violation+'/evidence').set(auth(officerToken)).attach('file',photo,'a.jpg');expect(e.status).toBe(201);
 expect((await request(app).get('/api/evidence/'+e.body.id).set(auth(otherToken))).status).toBe(404);
 expect((await request(app).get('/api/evidence/'+e.body.id).set(auth(adminToken))).status).toBe(200);
 expect((await request(app).post('/api/violations/'+violation+'/review').set(auth(officerToken)).send({status:'CONFIRMED',reason:'To‘qima tekshiruv sababi',version:1})).status).toBe(403);
 expect((await request(app).post('/api/violations/'+violation+'/review').set(auth(adminToken)).send({status:'CONFIRMED',reason:'To‘qima tekshiruv sababi',version:1})).status).toBe(200);
 expect((await request(app).get('/api/students/'+student).set(auth(adminToken))).body.warning).toBe('YELLOW');
 expect((await request(app).post('/api/violations/'+violation+'/review').set(auth(adminToken)).send({status:'REJECTED',reason:'Eski versiya bilan tekshiruv',version:1})).status).toBe(409);
 expect((await request(app).post('/api/violations/'+violation+'/challenges').set(auth(officerToken)).send({reason:'To‘qima yozuvga e’tiroz sababi'})).status).toBe(201);
 expect((await request(app).post('/api/violations/'+violation+'/review').set(auth(adminToken)).send({status:'CORRECTED',reason:'Tuzatish uchun yetarli sabab',description:'Yangilangan to‘qima tavsif',version:2})).status).toBe(200);
 expect((await request(app).get('/api/students/'+student).set(auth(adminToken))).body.warning).toBe('NEUTRAL');
 const detail=await request(app).get('/api/violations/'+violation).set(auth(adminToken));expect(detail.body.revisions.length).toBe(2);expect(detail.body.challenges[0].resolvedAt).toBeTruthy();
 expect((await request(app).get('/api/violations').set(auth(officerToken))).status).toBe(200);
 });
 it('ikki holat qizil, rad etish hisobni kamaytiradi, o‘zini tekshirish taqiqlangan',async()=>{
 const ids:string[]=[];
 for(let i=0;i<2;i++){
 const r=await request(app).post('/api/violations').set(auth(officerToken)).send({studentId:student,ruleId:rule,occurredAt:new Date().toISOString(),description:'Takroriy to‘qima sinov holati'});expect(r.status).toBe(201);ids.push(r.body.id);
 expect((await request(app).post('/api/violations/'+r.body.id+'/review').set(auth(adminToken)).send({status:'CONFIRMED',reason:'Mustaqil tekshiruv o‘tkazildi',version:1})).status).toBe(200);
 }
 expect((await request(app).get('/api/students/'+student).set(auth(adminToken))).body.warning).toBe('RED');
 for(const id of ids)expect((await request(app).post('/api/violations/'+id+'/review').set(auth(adminToken)).send({status:'REJECTED',reason:'Yozuv asosli ravishda rad etildi',version:2})).status).toBe(200);
 expect((await request(app).get('/api/students/'+student).set(auth(adminToken))).body.warning).toBe('NEUTRAL');
 const own=await request(app).post('/api/violations').set(auth(adminToken)).send({studentId:student,ruleId:rule,occurredAt:new Date().toISOString(),description:'Administrator kiritgan sinov yozuvi'});
 expect((await request(app).post('/api/violations/'+own.body.id+'/review').set(auth(adminToken)).send({status:'CONFIRMED',reason:'O‘z yozuvini tekshirish urinishi',version:1})).status).toBe(403);
 expect((await request(app).get('/api/violations/'+own.body.id).set(auth(otherToken))).status).toBe(404);
 });
 it('hisobot, bildirishnoma, audit va ma’lumotnoma endpointlari',async()=>{
 expect((await request(app).get('/api/dashboard').set(auth(officerToken))).status).toBe(200);
 expect((await request(app).get('/api/reports').set(auth(officerToken))).status).toBe(403);
 expect((await request(app).get('/api/reports').set(auth(adminToken))).body.students).toBe(2);
 for(const format of ['csv','pdf'])expect((await request(app).get('/api/reports/export?format='+format).set(auth(adminToken))).status).toBe(200);
 const ns=await request(app).get('/api/notifications').set(auth(adminToken));expect(ns.body.total).toBeGreaterThan(0);
 expect((await request(app).patch('/api/notifications/'+ns.body.items[0].id+'/read').set(auth(adminToken))).status).toBe(204);
 expect((await request(app).get('/api/audit').set(auth(superToken))).body.total).toBeGreaterThan(0);
 expect((await request(app).get('/api/audit').set(auth(adminToken))).status).toBe(403);
 expect((await request(app).get('/api/catalog').set(auth(officerToken))).status).toBe(200);
 for(const kind of ['faculties','departments','groups','rules']){const r=await request(app).post('/api/admin/'+kind).set(auth(superToken)).send({name:'Yangi '+kind,...(kind==='departments'?{parentId:faculty}:kind==='groups'?{parentId:(await db.academicGroup.findUniqueOrThrow({where:{id:group}})).departmentId}:{})});expect(r.status).toBe(201);expect((await request(app).patch('/api/admin/'+kind+'/'+r.body.id).set(auth(superToken)).send({name:'Yangilangan '+kind})).status).toBe(200);}
 });
 it('xodimlar, sessiyani bekor qilish, parol va saqlash nazorati',async()=>{
 const body={name:'Sinov yangi xodim',email:prefix+'new@example.invalid',username:prefix+'new',password:pass,roleId:'OFFICER',facultyId:null,canUpload:false,active:true};
 const created=await request(app).post('/api/employees').set(auth(superToken)).send(body);expect(created.status).toBe(201);expect(created.body.passwordHash).toBeUndefined();
 expect((await request(app).get('/api/employees').set(auth(superToken))).status).toBe(200);
 expect((await request(app).get('/api/employees/'+created.body.id).set(auth(superToken))).status).toBe(200);
 expect((await request(app).get('/api/employees/'+created.body.id).set(auth(otherToken))).status).toBe(404);
 const session=await request(app).post('/api/auth/login').send({login:body.username,password:pass});const t=session.body.token;
 const {password,...update}=body;expect((await request(app).patch('/api/employees/'+created.body.id).set(auth(superToken)).send({...update,active:false})).status).toBe(200);
 expect((await request(app).get('/api/auth/me').set(auth(t))).status).toBe(401);
 expect((await request(app).patch('/api/settings').set(auth(superToken)).send({name:'Yangilangan sinov',retentionDays:30})).status).toBe(200);
 expect((await request(app).delete('/api/students/'+student).set(auth(superToken))).status).toBe(204);
 expect((await request(app).post('/api/retention/purge').set(auth(superToken)).send({confirmation:'MUDDATI_TUGAGANLARNI_OCHIRISH'})).body.count).toBe(0);
 await db.student.update({where:{id:student},data:{archivedAt:new Date(Date.now()-40*86400000)}});
 expect((await request(app).post('/api/retention/purge').set(auth(superToken)).send({confirmation:'MUDDATI_TUGAGANLARNI_OCHIRISH'})).body.count).toBe(1);
 expect((await request(app).post('/api/auth/password').set(auth(officerToken)).send({current:pass,password:pass+'new'})).status).toBe(200);
 expect((await request(app).get('/api/auth/me').set(auth(officerToken))).status).toBe(401);
 expect((await request(app).post('/api/auth/logout').set(auth(adminToken))).status).toBe(204);
 expect((await request(app).get('/api/auth/me').set(auth(adminToken))).status).toBe(401);
 });
});
