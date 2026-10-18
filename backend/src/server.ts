import 'dotenv/config';
import { app } from './app.js';
import { db } from './db.js';
const server=app.listen(Number(process.env.PORT||4000),'0.0.0.0',()=>console.log('QALQON API ishga tushdi'));
async function close(){server.close(); await db.$disconnect(); process.exit(0);}
process.on('SIGTERM',close); process.on('SIGINT',close);
