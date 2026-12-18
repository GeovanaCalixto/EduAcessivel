import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {databaseAdapter,bucketAdapter} from '../netlify/lib/storage.mjs';
import worker from '../netlify/generated/worker.mjs';
test('Netlify PostgreSQL: sessions, private files, atomic quota and class limit',async()=>{
 const pg=new PGlite();
 try{
 await pg.exec(fs.readFileSync('netlify/database/migrations/202612150001_initial.sql','utf8'));
 await pg.exec(fs.readFileSync('netlify/database/migrations/202612170001_class_schedule.sql','utf8'));
 await pg.exec(fs.readFileSync('netlify/database/migrations/202612180001_attendance_messages.sql','utf8'));
 await pg.exec(fs.readFileSync('netlify/database/migrations/202612180002_document_text.sql','utf8'));
 const client={sql:{unsafe:async(q,a)=>(await pg.query(q,a)).rows},pool:{connect:async()=>({query:(q,a)=>pg.query(q,a),release(){}})}};
 const objects=new Map();const env={DB:databaseAdapter(client),BUCKET:bucketAdapter({set:async(k,v)=>objects.set(k,v),get:async k=>objects.get(k)||null,delete:async k=>objects.delete(k)})};
 function browser(){let cookie='';return async(path,body)=>{const r=await worker.fetch(new Request('https://edu.test/api/'+path,{method:body?'POST':'GET',headers:{Origin:'https://edu.test',Cookie:cookie,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})}),env);if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];return {status:r.status,data:await r.json()};};}
 const teacher=browser(),student=browser(),other=browser();
 for(const [b,name,role] of [[teacher,'teacher','teacher'],[student,'student','student'],[other,'other','student']])assert.equal((await b('register',{name,email:name+'@example.test',password:'safe-test-123',role})).status,201);
 const created=await teacher('classes',{title:'Ciências',subject:'Ciências'});assert.equal(created.status,200,JSON.stringify(created.data));
 assert.equal((await teacher('state')).data.classes.length,1);
 assert.equal((await other('state')).data.classes.length,0);
 const uploaded=await student('personal-pdf',{title:'Privado',filename:'private.pdf',base64:Buffer.from('%PDF-1.4\nhello').toString('base64')});assert.equal(uploaded.status,200,JSON.stringify(uploaded.data));
 assert.equal((await other('personal-files/'+uploaded.data.personalFiles[0].id)).status,404);
 assert.equal((await student('state')).data.entitlements.storageUsed,objects.values().next().value.length);
 for(const title of ['B','C'])assert.equal((await teacher('classes',{title,subject:'Teste'})).status,200);
 assert.equal((await teacher('classes',{title:'D',subject:'Teste'})).status,409);
 const owner=(await pg.query("SELECT id FROM users WHERE role='teacher'")).rows[0].id;
 await assert.rejects(pg.query('INSERT INTO classes VALUES($1,$2,$3,$4,$5)',['extra',owner,'Extra','Teste','X']),/class_limit/);
 const uid=(await pg.query("SELECT id FROM users WHERE name='student'")).rows[0].id;
 await pg.query('INSERT INTO ai_usage VALUES($1,$2,19)',[uid,'test-day']);
 const sql='INSERT INTO ai_usage(user_id,day,count) VALUES(?,?,1) ON CONFLICT(user_id,day) DO UPDATE SET count=ai_usage.count+1 WHERE ai_usage.count<20 RETURNING count';
 assert.equal((await env.DB.prepare(sql).bind(uid,'test-day').first()).count,20);
 assert.equal(await env.DB.prepare(sql).bind(uid,'test-day').first(),null);
 assert.equal((await student('chat',{question:'Explique evaporação'})).data.ai,false);
 }finally{await pg.close();}
});
