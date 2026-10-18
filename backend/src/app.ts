import express, { type Request, type Response, type NextFunction } from 'express';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import argon2 from 'argon2';
import { randomBytes, createHash } from 'node:crypto';
import multer from 'multer';
import sharp from 'sharp';
import PDFDocument from 'pdfkit';
import path from 'node:path';
import { Prisma, type User } from '@prisma/client';
import { db } from './db.js';
import { studentScope, isManager, warning, csvCell } from './policy.js';

declare global { namespace Express { interface Request { actor: User; sessionId: string; } } }
export const app=express();
app.disable('x-powered-by');
app.set('trust proxy',Number(process.env.TRUST_PROXY||0));
app.use(helmet());
app.use((_req,res,next)=>{res.set('Cache-Control','no-store'); next();});
app.use((req,res,next)=>{if(process.env.NODE_ENV==='production' && !req.secure) return res.status(400).json({message:'HTTPS ulanishi talab qilinadi'}); next();});
app.use(express.json({limit:'100kb'}));
app.use(rateLimit({windowMs:60000,limit:300,standardHeaders:'draft-8',legacyHeaders:false,message:{message:'So‘rovlar ko‘p. Birozdan keyin urinib ko‘ring'}}));
const loginLimit=rateLimit({windowMs:15*60000,limit:20,standardHeaders:'draft-8',legacyHeaders:false,message:{message:'Kirish urinishlari ko‘p. 15 daqiqa kuting'}});
const uuid=z.string().uuid();
const text=z.string().trim().min(1).max(200);
const password=z.string().min(12).max(128);
const hash=(s:string)=>createHash('sha256').update(s).digest('hex');
const safeUser=(u:User)=>({id:u.id,email:u.email,username:u.username,name:u.name,roleId:u.roleId,facultyId:u.facultyId,universityId:u.universityId,canUpload:u.canUpload,active:u.active});
class HttpError extends Error { constructor(public status:number,message:string){super(message);} }
function fail(status:number,message:string):never{throw new HttpError(status,message);}
const manager=(req:Request,_res:Response,next:NextFunction)=>{if(!isManager(req.actor)) return next(new HttpError(403,'Bu amal uchun ruxsat yo‘q')); next();};
const superAdmin=(req:Request,_res:Response,next:NextFunction)=>{if(req.actor.roleId!=='SUPER_ADMIN')return next(new HttpError(403,'Faqat bosh administrator uchun')); next();};
const pagination=(q:any)=>z.object({page:z.coerce.number().int().min(1).max(10000).default(1),limit:z.coerce.number().int().min(1).max(50).default(20)}).parse(q);
const audit=(tx:Prisma.TransactionClient,u:User,action:string,targetId?:string,metadata?:Prisma.InputJsonValue)=>tx.auditLog.create({data:{universityId:u.universityId,actorId:u.id,action,targetId,metadata}});
const studentSelect={id:true,universityId:true,facultyId:true,groupId:true,studentNumber:true,firstName:true,lastName:true,middleName:true,fieldOfStudy:true,year:true,status:true,createdAt:true,updatedAt:true,faculty:{select:{name:true}},group:{select:{name:true}},_count:{select:{violations:{where:{status:'CONFIRMED' as const}}}}};
const decorate=(s:any)=>({...s,confirmedCount:s._count.violations,warning:warning(s._count.violations)});
async function getStudent(u:User,id:string){const s=await db.student.findFirst({where:{id:uuid.parse(id),...studentScope(u)},select:studentSelect}); if(!s)fail(404,'Talaba topilmadi'); return s;}
async function getViolation(u:User,id:string){const v=await db.violation.findFirst({where:{id:uuid.parse(id),universityId:u.universityId,student:studentScope(u)},include:{student:{select:studentSelect},rule:true,reporter:{select:{id:true,name:true}},evidence:{select:{id:true,createdAt:true}},revisions:{orderBy:{createdAt:'asc'},include:{reviewer:{select:{name:true}}}},challenges:{orderBy:{createdAt:'desc'}}}}); if(!v)fail(404,'Yozuv topilmadi'); return v;}
const notify=async(tx:Prisma.TransactionClient,ids:string[],message:string)=>{if(ids.length) await tx.notification.createMany({data:[...new Set(ids)].map(userId=>({userId,message}))});};
async function reviewers(universityId:string,facultyId:string){return (await db.user.findMany({where:{universityId,active:true,roleId:{in:['ADMIN','SUPER_ADMIN']},OR:[{facultyId:null},{facultyId}]},select:{id:true}})).map(u=>u.id);}

app.get('/health',async(_req,res)=>{await db.$queryRaw`SELECT 1`; res.json({status:'ok'});});
const dummyHash=argon2.hash(randomBytes(32).toString('hex'));
app.post('/api/auth/login',loginLimit,async(req,res)=>{
 const b=z.object({login:text,password:z.string().min(1).max(128)}).strict().parse(req.body);
 const login=b.login.toLowerCase();
 const u=await db.user.findFirst({where:{OR:[{email:login},{username:login}]}});
 const valid=await argon2.verify(u?.passwordHash||await dummyHash,b.password);
 if(!u||!u.active||!valid){if(u)await audit(db,u,'LOGIN_FAILED');fail(401,'Login yoki parol noto‘g‘ri');}
 const token=randomBytes(32).toString('base64url');
 const expiresAt=new Date(Date.now()+Math.min(24,Math.max(1,Number(process.env.SESSION_HOURS)||8))*3600000);
 await db.$transaction(async tx=>{await tx.session.create({data:{tokenHash:hash(token),userId:u.id,expiresAt}});await audit(tx,u,'LOGIN');});
 res.json({token,expiresAt,user:safeUser(u)});
});
app.use('/api',async(req,_res,next)=>{
 const raw=req.headers.authorization?.match(/^Bearer ([A-Za-z0-9_-]{43})$/)?.[1];
 if(!raw)fail(401,'Hisobingizga kiring');
 const session=await db.session.findUnique({where:{tokenHash:hash(raw)},include:{user:true}});
 if(!session||session.expiresAt<=new Date()||!session.user.active)fail(401,'Sessiya tugadi. Qayta kiring');
 req.actor=session.user; req.sessionId=session.id; next();
});
app.get('/api/auth/me',(req,res)=>res.json(safeUser(req.actor)));
app.post('/api/auth/logout',async(req,res)=>{await db.$transaction(async tx=>{await tx.session.deleteMany({where:{id:req.sessionId}});await audit(tx,req.actor,'LOGOUT');});res.status(204).end();});
app.post('/api/auth/password',async(req,res)=>{
 const b=z.object({current:z.string().max(128),password}).strict().parse(req.body);
 if(!await argon2.verify(req.actor.passwordHash,b.current))fail(400,'Joriy parol noto‘g‘ri');
 const passwordHash=await argon2.hash(b.password);
 await db.$transaction(async tx=>{await tx.user.update({where:{id:req.actor.id},data:{passwordHash}});await tx.session.deleteMany({where:{userId:req.actor.id}});await audit(tx,req.actor,'PASSWORD_CHANGED');});
 res.json({message:'Parol yangilandi. Qayta kiring'});
});
app.get('/api/catalog',async(req,res)=>{
 const u=req.actor;
 const [university,faculties,departments,groups,rules]=await Promise.all([
 db.university.findUnique({where:{id:u.universityId},select:{id:true,name:true,retentionDays:true}}),
 db.faculty.findMany({where:{universityId:u.universityId,...(u.facultyId?{id:u.facultyId}:{})},orderBy:{name:'asc'}}),
 db.department.findMany({where:{universityId:u.universityId,...(u.facultyId?{facultyId:u.facultyId}:{})},orderBy:{name:'asc'}}),
 db.academicGroup.findMany({where:{universityId:u.universityId,...(u.facultyId?{department:{facultyId:u.facultyId}}:{})},include:{department:{select:{facultyId:true}}},orderBy:{name:'asc'}}),
 db.universityRule.findMany({where:{universityId:u.universityId},orderBy:{title:'asc'}})]);
 res.json({university,faculties,departments,groups,rules});
});
app.get('/api/students',async(req,res)=>{
 const {page,limit}=pagination(req.query);
 const f=z.object({q:z.string().trim().max(100).optional(),facultyId:uuid.optional(),groupId:uuid.optional(),year:z.coerce.number().int().min(1).max(8).optional()}).parse(req.query);
 if(req.actor.facultyId&&f.facultyId&&req.actor.facultyId!==f.facultyId)fail(403,'Fakultet uchun ruxsat yo‘q');
 const where:Prisma.StudentWhereInput={...studentScope(req.actor),...(f.facultyId?{facultyId:f.facultyId}:{}),...(f.groupId?{groupId:f.groupId}:{}),...(f.year?{year:f.year}:{}),...(f.q?{OR:['firstName','lastName','middleName','studentNumber'].map(k=>({[k]:{contains:f.q,mode:'insensitive'}}))}:{})};
 const [items,total]=await db.$transaction([db.student.findMany({where,select:studentSelect,orderBy:[{lastName:'asc'},{id:'asc'}],skip:(page-1)*limit,take:limit}),db.student.count({where})]);
 await audit(db,req.actor,'STUDENTS_LIST',undefined,{page});
 res.json({items:items.map(decorate),total,page,limit});
});
const studentBody=z.object({studentNumber:text,firstName:text,lastName:text,middleName:z.string().trim().max(200).nullable().optional(),fieldOfStudy:text,year:z.number().int().min(1).max(8),facultyId:uuid,groupId:uuid,status:z.enum(['ACTIVE','GRADUATED','SUSPENDED']).default('ACTIVE')}).strict();
async function validatePlacement(u:User,b:{facultyId:string;groupId:string}){
 if(u.facultyId&&u.facultyId!==b.facultyId)fail(403,'Fakultet uchun ruxsat yo‘q');
 const group=await db.academicGroup.findFirst({where:{id:b.groupId,universityId:u.universityId,department:{facultyId:b.facultyId}}});
 if(!group)fail(400,'Fakultet va guruh bir-biriga mos emas');
}
app.post('/api/students',manager,async(req,res)=>{
 const b=studentBody.parse(req.body); await validatePlacement(req.actor,b);
 const s=await db.$transaction(async tx=>{const s=await tx.student.create({data:{...b,universityId:req.actor.universityId},select:studentSelect});await audit(tx,req.actor,'STUDENT_CREATED',s.id);return s;});res.status(201).json(decorate(s));
});
app.get('/api/students/:id',async(req,res)=>{const s=await getStudent(req.actor,String(req.params.id));await audit(db,req.actor,'STUDENT_VIEWED',s.id);res.json(decorate(s));});
app.patch('/api/students/:id',manager,async(req,res)=>{
 const s=await getStudent(req.actor,String(req.params.id));const b=studentBody.parse(req.body);await validatePlacement(req.actor,b);
 const updated=await db.$transaction(async tx=>{const out=await tx.student.update({where:{id:s.id},data:b,select:studentSelect});await audit(tx,req.actor,'STUDENT_UPDATED',s.id,{changedFields:Object.keys(b)});return out;});res.json(decorate(updated));
});
app.delete('/api/students/:id',superAdmin,async(req,res)=>{const s=await getStudent(req.actor,String(req.params.id));await db.$transaction(async tx=>{await tx.student.update({where:{id:s.id},data:{archivedAt:new Date()}});await audit(tx,req.actor,'STUDENT_ARCHIVED',s.id);});res.status(204).end();});
const upload=multer({storage:multer.memoryStorage(),limits:{fileSize:5*1024*1024,files:1,fields:0}}).single('file');
async function imageData(req:Request){if(!req.file)fail(400,'Rasm tanlang');try{return await sharp(req.file.buffer,{limitInputPixels:20_000_000,animated:false}).rotate().resize(1600,1600,{fit:'inside',withoutEnlargement:true}).jpeg({quality:85}).toBuffer();}catch{fail(400,'Rasm formati noto‘g‘ri yoki o‘lchami juda katta');}}
app.post('/api/students/:id/photo',manager,upload,async(req,res)=>{const s=await getStudent(req.actor,String(req.params.id));const photo=await imageData(req);await db.$transaction(async tx=>{await tx.student.update({where:{id:s.id},data:{photo:new Uint8Array(photo)}});await audit(tx,req.actor,'PHOTO_UPDATED',s.id);});res.status(204).end();});
app.get('/api/students/:id/photo',async(req,res)=>{const s=await getStudent(req.actor,String(req.params.id));const photo=await db.student.findUnique({where:{id:s.id},select:{photo:true}});if(!photo?.photo)fail(404,'Rasm yo‘q');await audit(db,req.actor,'PHOTO_VIEWED',s.id);res.type('jpeg').send(Buffer.from(photo.photo));});
app.get('/api/violations',async(req,res)=>{
 const {page,limit}=pagination(req.query);
 const f=z.object({studentId:uuid.optional(),status:z.enum(['PENDING','CONFIRMED','REJECTED','CORRECTED']).optional()}).parse(req.query);
 const where:Prisma.ViolationWhereInput={universityId:req.actor.universityId,student:studentScope(req.actor),...f};
 const [items,total]=await db.$transaction([db.violation.findMany({where,include:{rule:true,student:{select:{id:true,firstName:true,lastName:true,studentNumber:true}},reporter:{select:{name:true}}},orderBy:[{occurredAt:'asc'},{id:'asc'}],skip:(page-1)*limit,take:limit}),db.violation.count({where})]);
 await audit(db,req.actor,'VIOLATIONS_LIST');res.json({items,total,page,limit});
});
app.post('/api/violations',async(req,res)=>{
 const b=z.object({studentId:uuid,ruleId:uuid,occurredAt:z.string().datetime({offset:true}).refine(s=>Date.parse(s)<=Date.now()+60000,'Kelajak sanasi mumkin emas'),description:z.string().trim().min(10).max(5000)}).strict().parse(req.body);
 const s=await getStudent(req.actor,b.studentId);
 if(!await db.universityRule.findFirst({where:{id:b.ruleId,universityId:req.actor.universityId,active:true}}))fail(400,'Faol qoida topilmadi');
 const ids=await reviewers(req.actor.universityId,s.facultyId);
 const v=await db.$transaction(async tx=>{const v=await tx.violation.create({data:{...b,occurredAt:new Date(b.occurredAt),universityId:req.actor.universityId,reporterId:req.actor.id}});await audit(tx,req.actor,'VIOLATION_CREATED',v.id);await notify(tx,ids,'Yangi qoidabuzarlik tekshiruvni kutmoqda');return v;});res.status(201).json(v);
});
app.get('/api/violations/:id',async(req,res)=>{const v=await getViolation(req.actor,String(req.params.id));await audit(db,req.actor,'VIOLATION_VIEWED',v.id);res.json(v);});
app.post('/api/violations/:id/review',manager,async(req,res)=>{
 const b=z.object({status:z.enum(['CONFIRMED','REJECTED','CORRECTED']),reason:z.string().trim().min(10).max(2000),description:z.string().trim().min(10).max(5000).optional(),ruleId:uuid.optional(),version:z.number().int().positive()}).strict().parse(req.body);
 const v=await getViolation(req.actor,String(req.params.id));
 if(v.version!==b.version)fail(409,'Yozuv yangilangan. Sahifani qayta oching');
 if(v.reporterId===req.actor.id)fail(403,'O‘zingiz kiritgan yozuvni boshqa administrator tekshirishi kerak');
 if(b.status!=='CORRECTED'&&(b.description||b.ruleId))fail(400,'Matnni o‘zgartirish uchun Tuzatilgan holatini tanlang');
 if(b.ruleId&&!await db.universityRule.findFirst({where:{id:b.ruleId,universityId:req.actor.universityId,active:true}}))fail(400,'Qoida topilmadi');
 const out=await db.$transaction(async tx=>{
 const data={status:b.status,...(b.description?{description:b.description}:{}),...(b.ruleId?{ruleId:b.ruleId}:{}),version:{increment:1}};
 const result=await tx.violation.updateMany({where:{id:v.id,version:b.version},data});if(!result.count)fail(409,'Yozuv yangilangan. Sahifani qayta oching');
 const after=await tx.violation.findUniqueOrThrow({where:{id:v.id}});
 await tx.violationRevision.create({data:{violationId:v.id,reviewerId:req.actor.id,reason:b.reason,before:{status:v.status,description:v.description,ruleId:v.ruleId},after:{status:after.status,description:after.description,ruleId:after.ruleId}}});
 await tx.challenge.updateMany({where:{violationId:v.id,resolvedAt:null},data:{resolvedAt:new Date()}});
 await audit(tx,req.actor,'VIOLATION_REVIEWED',v.id,{status:b.status});await notify(tx,[v.reporterId],`Yozuvingiz bo‘yicha tekshiruv natijasi yangilandi`);return after;});res.json(out);
});
app.post('/api/violations/:id/challenges',async(req,res)=>{
 const b=z.object({reason:z.string().trim().min(10).max(2000)}).strict().parse(req.body);const v=await getViolation(req.actor,String(req.params.id));const ids=await reviewers(req.actor.universityId,v.student.facultyId);
 const c=await db.$transaction(async tx=>{const c=await tx.challenge.create({data:{violationId:v.id,authorId:req.actor.id,...b}});await audit(tx,req.actor,'CHALLENGE_CREATED',v.id);await notify(tx,ids,'Yozuv bo‘yicha e’tiroz kelib tushdi');return c;});res.status(201).json(c);
});
app.post('/api/violations/:id/evidence', (req,_res,next)=>{if(!req.actor.canUpload) return next(new HttpError(403,'Dalil yuklashga ruxsat yo‘q'));next();},upload,async(req,res)=>{
 const v=await getViolation(req.actor,String(req.params.id));
 if(v.status!=='PENDING'||(v.reporterId!==req.actor.id&&!isManager(req.actor)))fail(403,'Faqat kutilayotgan tegishli yozuvga dalil qo‘shish mumkin');
 const data=await imageData(req);
 const e=await db.$transaction(async tx=>{
 await tx.$queryRaw`SELECT id FROM violations WHERE id = ${v.id}::uuid FOR UPDATE`;
 const current=await tx.violation.findUniqueOrThrow({where:{id:v.id}});if(current.status!=='PENDING')fail(409,'Yozuv holati o‘zgardi');
 if(await tx.evidenceFile.count({where:{violationId:v.id}})>=5)fail(400,'Bir yozuvga ko‘pi bilan 5 rasm');
 const e=await tx.evidenceFile.create({data:{violationId:v.id,data:new Uint8Array(data)},select:{id:true}});await audit(tx,req.actor,'EVIDENCE_CREATED',e.id);return e;});res.status(201).json(e);
});
app.get('/api/evidence/:id',async(req,res)=>{const e=await db.evidenceFile.findFirst({where:{id:uuid.parse(req.params.id),violation:{universityId:req.actor.universityId,student:studentScope(req.actor)}},select:{id:true,data:true}});if(!e)fail(404,'Dalil topilmadi');await audit(db,req.actor,'EVIDENCE_VIEWED',e.id);res.type('jpeg').send(Buffer.from(e.data));});

async function statistics(u:User){
 const scope=studentScope(u);
 const where:Prisma.ViolationWhereInput={universityId:u.universityId,student:scope};
 const [students,confirmed,pending,repeatGroups,facultyRows,courseRows,months]=await Promise.all([
 db.student.count({where:scope}),db.violation.count({where:{...where,status:'CONFIRMED'}}),db.violation.count({where:{...where,status:'PENDING'}}),
 db.violation.groupBy({by:['studentId'],where:{...where,status:'CONFIRMED'},_count:{_all:true},having:{studentId:{_count:{gte:2}}}}),
 db.$queryRaw<any[]>`SELECT f.name, COUNT(v.id)::int AS count FROM faculties f JOIN students s ON s."facultyId"=f.id LEFT JOIN violations v ON v."studentId"=s.id AND v.status='CONFIRMED' WHERE s."universityId"=${u.universityId}::uuid AND s."archivedAt" IS NULL AND (${u.facultyId}::uuid IS NULL OR s."facultyId"=${u.facultyId}::uuid) GROUP BY f.id,f.name ORDER BY f.name`,
 db.$queryRaw<any[]>`SELECT s.year, COUNT(v.id)::int AS count FROM students s LEFT JOIN violations v ON v."studentId"=s.id AND v.status='CONFIRMED' WHERE s."universityId"=${u.universityId}::uuid AND s."archivedAt" IS NULL AND (${u.facultyId}::uuid IS NULL OR s."facultyId"=${u.facultyId}::uuid) GROUP BY s.year ORDER BY s.year`,
 db.$queryRaw<any[]>`SELECT to_char(v."occurredAt" AT TIME ZONE 'UTC' AT TIME ZONE 'Asia/Tashkent','YYYY-MM') AS month, COUNT(*)::int AS count FROM violations v JOIN students s ON s.id=v."studentId" WHERE s."universityId"=${u.universityId}::uuid AND s."archivedAt" IS NULL AND (${u.facultyId}::uuid IS NULL OR s."facultyId"=${u.facultyId}::uuid) AND v.status='CONFIRMED' GROUP BY month ORDER BY month DESC LIMIT 24`
 ]);return {students,confirmed,pending,repeat:repeatGroups.length,byFaculty:facultyRows,byCourse:courseRows,monthly:months};
}
app.get('/api/dashboard',async(req,res)=>{res.json(await statistics(req.actor));});
app.get('/api/reports',manager,async(req,res)=>{const data=await statistics(req.actor);await audit(db,req.actor,'REPORT_VIEWED');res.json(data);});
app.get('/api/reports/export',manager,async(req,res)=>{
 const format=z.enum(['csv','pdf']).parse(req.query.format);const d=await statistics(req.actor);
 const rows=[['Ko‘rsatkich','Soni'],['Talabalar',d.students],['Tasdiqlangan',d.confirmed],['Kutilayotgan',d.pending],['Takroriy holatli talabalar',d.repeat],...d.byFaculty.map(x=>['Fakultet: '+x.name,x.count]),...d.byCourse.map(x=>['Kurs: '+x.year,x.count]),...d.monthly.map(x=>['Oy: '+x.month,x.count])];
 await audit(db,req.actor,'REPORT_EXPORTED',undefined,{format});
 res.attachment('qalqon-hisobot.'+format);
 if(format==='csv'){res.type('text/csv; charset=utf-8').send('\ufeff'+rows.map(r=>r.map(csvCell).join(',')).join('\r\n'));return;}
 const doc=new PDFDocument({margin:48});res.type('application/pdf');doc.pipe(res);doc.font(path.resolve('assets/DejaVuSans.ttf'));doc.fontSize(22).text('QALQON — Hisobot');doc.fontSize(10).text(new Date().toISOString()).moveDown();for(const row of rows)doc.fontSize(12).text(`${row[0]}: ${row[1]}`).moveDown(0.4);doc.end();
});
app.get('/api/notifications',async(req,res)=>{const {page,limit}=pagination(req.query);const where={userId:req.actor.id};const [items,total]=await db.$transaction([db.notification.findMany({where,orderBy:{createdAt:'desc'},skip:(page-1)*limit,take:limit}),db.notification.count({where})]);res.json({items,total,page,limit});});
app.patch('/api/notifications/:id/read',async(req,res)=>{const out=await db.notification.updateMany({where:{id:uuid.parse(req.params.id),userId:req.actor.id},data:{readAt:new Date()}});if(!out.count)fail(404,'Bildirishnoma topilmadi');res.status(204).end();});
app.get('/api/employees',superAdmin,async(req,res)=>{const {page,limit}=pagination(req.query);const where={universityId:req.actor.universityId};const [items,total]=await db.$transaction([db.user.findMany({where,orderBy:{createdAt:'desc'},skip:(page-1)*limit,take:limit}),db.user.count({where})]);res.json({items:items.map(safeUser),total,page,limit});});
app.get('/api/employees/:id',superAdmin,async(req,res)=>{const u=await db.user.findFirst({where:{id:uuid.parse(req.params.id),universityId:req.actor.universityId}});if(!u)fail(404,'Xodim topilmadi');res.json(safeUser(u));});
const employeeBody=z.object({name:text,email:z.string().email().toLowerCase(),username:z.string().regex(/^[a-z0-9_.-]{3,50}$/),roleId:z.enum(['SUPER_ADMIN','ADMIN','OFFICER']),facultyId:uuid.nullable(),canUpload:z.boolean(),active:z.boolean()}).strict();
async function validateEmployee(u:User,b:z.infer<typeof employeeBody>){if(b.roleId==='SUPER_ADMIN'&&b.facultyId)fail(400,'Bosh administrator universitet miqyosida ishlaydi');if(b.facultyId&&!await db.faculty.findFirst({where:{id:b.facultyId,universityId:u.universityId}}))fail(400,'Fakultet topilmadi');}
app.post('/api/employees',superAdmin,async(req,res)=>{const b=employeeBody.extend({password}).parse(req.body);await validateEmployee(req.actor,b);const {password:p,...data}=b;const passwordHash=await argon2.hash(p);const out=await db.$transaction(async tx=>{const u=await tx.user.create({data:{...data,passwordHash,universityId:req.actor.universityId}});await audit(tx,req.actor,'EMPLOYEE_CREATED',u.id);return u;});res.status(201).json(safeUser(out));});
app.patch('/api/employees/:id',superAdmin,async(req,res)=>{
 const id=uuid.parse(req.params.id);if(id===req.actor.id)fail(400,'O‘z ruxsatlaringizni bu yerdan o‘zgartira olmaysiz');
 const existing=await db.user.findFirst({where:{id,universityId:req.actor.universityId}});if(!existing)fail(404,'Xodim topilmadi');
 const b=employeeBody.extend({password:password.optional()}).parse(req.body);await validateEmployee(req.actor,b);const {password:p,...data}=b;const passwordHash=p?await argon2.hash(p):undefined;
 const out=await db.$transaction(async tx=>{const u=await tx.user.update({where:{id},data:{...data,...(passwordHash?{passwordHash}:{})}});await tx.session.deleteMany({where:{userId:id}});await audit(tx,req.actor,'EMPLOYEE_UPDATED',id);return u;});res.json(safeUser(out));
});
app.get('/api/audit',superAdmin,async(req,res)=>{const {page,limit}=pagination(req.query);const where={universityId:req.actor.universityId};const [items,total]=await db.$transaction([db.auditLog.findMany({where,orderBy:{createdAt:'desc'},include:{actor:{select:{name:true}}},skip:(page-1)*limit,take:limit}),db.auditLog.count({where})]);res.json({items,total,page,limit});});
app.patch('/api/settings',superAdmin,async(req,res)=>{const b=z.object({name:text,retentionDays:z.number().int().min(30).max(3650)}).strict().parse(req.body);const out=await db.$transaction(async tx=>{const u=await tx.university.update({where:{id:req.actor.universityId},data:b});await audit(tx,req.actor,'SETTINGS_UPDATED',u.id,b);return u;});res.json(out);});
app.post('/api/retention/purge',superAdmin,async(req,res)=>{
 z.object({confirmation:z.literal('MUDDATI_TUGAGANLARNI_OCHIRISH')}).strict().parse(req.body);
 const university=await db.university.findUniqueOrThrow({where:{id:req.actor.universityId}});const cutoff=new Date(Date.now()-university.retentionDays*86400000);
 const out=await db.$transaction(async tx=>{const out=await tx.student.deleteMany({where:{universityId:req.actor.universityId,archivedAt:{lte:cutoff}}});await tx.session.deleteMany({where:{expiresAt:{lt:new Date()}}});await tx.notification.deleteMany({where:{user:{universityId:req.actor.universityId},createdAt:{lt:cutoff},readAt:{not:null}}});await audit(tx,req.actor,'RETENTION_PURGE',undefined,{count:out.count});return out;});res.json(out);
});
// Catalog creation and rename deliberately share validation and tenant scoping.
for(const kind of ['faculties','departments','groups','rules'] as const){
 app.post('/api/admin/'+kind,superAdmin,async(req,res)=>{
 const b=z.object({name:text,parentId:uuid.optional()}).strict().parse(req.body);const u=req.actor;
 if(kind==='departments'&&!await db.faculty.findFirst({where:{id:b.parentId||'00000000-0000-0000-0000-000000000000',universityId:u.universityId}}))fail(400,'Fakultet tanlang');
 if(kind==='groups'&&!await db.department.findFirst({where:{id:b.parentId||'00000000-0000-0000-0000-000000000000',universityId:u.universityId}}))fail(400,'Kafedra tanlang');
 const out=await db.$transaction(async tx=>{const base={universityId:u.universityId};const row=kind==='faculties'?await tx.faculty.create({data:{...base,name:b.name}}):kind==='departments'?await tx.department.create({data:{...base,name:b.name,facultyId:b.parentId!}}):kind==='groups'?await tx.academicGroup.create({data:{...base,name:b.name,departmentId:b.parentId!}}):await tx.universityRule.create({data:{...base,title:b.name}});await audit(tx,u,'CATALOG_CREATED',row.id,{kind});return row;});res.status(201).json(out);
 });
 app.patch('/api/admin/'+kind+'/:id',superAdmin,async(req,res)=>{
 const id=uuid.parse(req.params.id);const b=z.object({name:text,active:z.boolean().optional()}).strict().parse(req.body);const where={id,universityId:req.actor.universityId};
 const out=await db.$transaction(async tx=>{const row=kind==='faculties'?await tx.faculty.updateMany({where,data:{name:b.name}}):kind==='departments'?await tx.department.updateMany({where,data:{name:b.name}}):kind==='groups'?await tx.academicGroup.updateMany({where,data:{name:b.name}}):await tx.universityRule.updateMany({where,data:{title:b.name,active:b.active}});if(!row.count)fail(404,'Ma’lumot topilmadi');await audit(tx,req.actor,'CATALOG_UPDATED',id,{kind});return row;});res.json(out);
 });
}
app.use((_req,res)=>res.status(404).json({message:'Sahifa yoki API topilmadi'}));
app.use((err:any,_req:Request,res:Response,_next:NextFunction)=>{
 if(err instanceof z.ZodError)return res.status(400).json({message:'Maydonlarni tekshiring',fields:err.issues.map(i=>({path:i.path.join('.'),message:i.message}))});
 if(err instanceof HttpError)return res.status(err.status).json({message:err.message});
 if(err instanceof multer.MulterError)return res.status(400).json({message:'Fayl 5 MB dan oshmasligi va bitta rasm bo‘lishi kerak'});
 if(err?.code==='P2002')return res.status(409).json({message:'Bunday ma’lumot allaqachon mavjud'});
 if(err?.code==='P2003')return res.status(400).json({message:'Bog‘langan ma’lumot noto‘g‘ri'});
 if(err?.type==='entity.parse.failed')return res.status(400).json({message:'So‘rov formati noto‘g‘ri'});
 if(err?.type==='entity.too.large')return res.status(413).json({message:'So‘rov hajmi juda katta'});
 console.error('QALQON_SERVER_ERROR',err?.code||err?.name);res.status(500).json({message:'Serverda xatolik. Keyinroq urinib ko‘ring'});
});
