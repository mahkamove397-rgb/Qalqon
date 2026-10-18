import {defineConfig} from 'vitest/config';
if(process.env.TEST_DATABASE_URL) process.env.DATABASE_URL=process.env.TEST_DATABASE_URL;
export default defineConfig({test:{fileParallelism:false,testTimeout:20000,hookTimeout:60000}});
