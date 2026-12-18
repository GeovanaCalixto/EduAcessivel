import {databaseHealth} from './database-health.mjs';
import {createClient} from '@supabase/supabase-js';import worker from '../dist/server/worker.mjs';import {postgresPool,postgresAdapter} from './database.mjs';import {supabaseBucket} from './storage.mjs';import {createAppServer} from './http.mjs';import {readPdfText} from '../netlify/lib/pdf-text.mjs';
const required=['DATABASE_URL','SUPABASE_URL','SUPABASE_SERVICE_ROLE_KEY','GROQ_API_KEY'];for(const key of required)if(!process.env[key])throw Error('Configure '+key+' no servidor.');
if(process.env.EDU_MIGRATE_FROM_NETLIFY==='1'){const {runMigration}=await import('./run-migration.mjs');await runMigration();}
const origin=process.env.APP_ORIGIN||process.env.RENDER_EXTERNAL_URL;if(!origin)throw Error('Configure APP_ORIGIN ou RENDER_EXTERNAL_URL.');
const pool=postgresPool(process.env.DATABASE_URL,{ca:process.env.DATABASE_CA_CERT});pool.on('error',()=>console.error('Conexão do banco temporariamente indisponível.'));
const client=createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const env={DB:postgresAdapter(pool),BUCKET:supabaseBucket(client),READ_PDF:readPdfText,GROQ_API_KEY:process.env.GROQ_API_KEY,EDU_AI_MODEL:process.env.EDU_AI_MODEL};
const server=createAppServer(worker,env,{origin,health:databaseHealth(pool)});server.requestTimeout=90000;server.headersTimeout=10000;
server.listen(Number(process.env.PORT)||3000,'0.0.0.0',()=>console.log('EduAcessível iniciado.'));
for(const signal of ['SIGTERM','SIGINT'])process.on(signal,()=>{server.close(async()=>{await pool.end();process.exit(0);});setTimeout(()=>process.exit(1),10000).unref();});
