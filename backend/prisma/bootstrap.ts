import 'dotenv/config';
import {db} from '../src/db.js';
import argon2 from 'argon2';
import {z} from 'zod';
const env=z.object({BOOTSTRAP_EMAIL:z.string().email(),BOOTSTRAP_PASSWORD:z.string().min(12),BOOTSTRAP_UNIVERSITY:z.string().min(2)}).parse(process.env);
try{
 const email=env.BOOTSTRAP_EMAIL.toLowerCase();
 if(await db.user.findUnique({where:{email}}))throw new Error('Hisob mavjud. Bootstrap mavjud parolni almashtirmaydi.');
 await db.$transaction(async tx=>{
 for(const id of ['SUPER_ADMIN','ADMIN','OFFICER'] as const)await tx.role.upsert({where:{id},create:{id},update:{}});
 const university=await tx.university.create({data:{name:env.BOOTSTRAP_UNIVERSITY}});
 const u=await tx.user.create({data:{universityId:university.id,email,username:email.split('@')[0]+'.admin',name:'Bosh administrator',passwordHash:await argon2.hash(env.BOOTSTRAP_PASSWORD),roleId:'SUPER_ADMIN',canUpload:true}});
 await tx.auditLog.create({data:{universityId:university.id,actorId:u.id,action:'BOOTSTRAP'}});
 });console.log('Bosh administrator yaratildi. BOOTSTRAP_PASSWORD ni muhitdan olib tashlang.');
}finally{await db.$disconnect();}
