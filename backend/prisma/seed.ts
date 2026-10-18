import 'dotenv/config';
import {db} from '../src/db.js';
import argon2 from 'argon2';
import {z} from 'zod';
if(process.env.NODE_ENV==='production')throw new Error('Production muhitda demo seed taqiqlangan');
const password=z.string().min(12).parse(process.env.SEED_PASSWORD);
try{
 const passwordHash=await argon2.hash(password);
 await db.$transaction(async tx=>{
 for(const id of ['SUPER_ADMIN','ADMIN','OFFICER'] as const)await tx.role.upsert({where:{id},create:{id},update:{}});
 const university=await tx.university.upsert({where:{id:'10000000-0000-4000-8000-000000000001'},create:{id:'10000000-0000-4000-8000-000000000001',name:'QALQON Sinov Universiteti (to‘qima)'},update:{}});
 const faculty=await tx.faculty.upsert({where:{universityId_name:{universityId:university.id,name:'Sinov texnologiyalar fakulteti'}},create:{universityId:university.id,name:'Sinov texnologiyalar fakulteti'},update:{}});
 const department=await tx.department.upsert({where:{facultyId_name:{facultyId:faculty.id,name:'Sinov kafedrasi'}},create:{universityId:university.id,facultyId:faculty.id,name:'Sinov kafedrasi'},update:{}});
 const group=await tx.academicGroup.upsert({where:{departmentId_name:{departmentId:department.id,name:'TEST-101'}},create:{universityId:university.id,departmentId:department.id,name:'TEST-101'},update:{}});
 for(const [username,roleId,name] of [['admin','SUPER_ADMIN','Sinov bosh administratori'],['reviewer','ADMIN','Sinov tekshiruvchisi'],['officer','OFFICER','Sinov xavfsizlik xodimi']] as const)await tx.user.upsert({where:{username},create:{universityId:university.id,username,email:username+'@example.invalid',name,roleId,passwordHash,canUpload:true},update:{}});
 for(const title of ['Ichki tartibga rioya qilmaslik','Ruxsatnomasiz hududga kirish','O‘quv jarayoniga xalaqit berish'])await tx.universityRule.upsert({where:{universityId_title:{universityId:university.id,title}},create:{universityId:university.id,title},update:{}});
 for(let i=1;i<=8;i++)await tx.student.upsert({where:{universityId_studentNumber:{universityId:university.id,studentNumber:'TEST-'+String(i).padStart(3,'0')}},create:{universityId:university.id,facultyId:faculty.id,groupId:group.id,studentNumber:'TEST-'+String(i).padStart(3,'0'),firstName:'Sinov '+i,lastName:'To‘qima talaba',fieldOfStudy:'Sinov yo‘nalishi',year:1},update:{}});
 });console.log('To‘qima ma’lumotlar yaratildi. Loginlar: admin, reviewer, officer. Parol: o‘zingiz kiritgan SEED_PASSWORD.');
}finally{await db.$disconnect();}
