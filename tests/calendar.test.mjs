import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {databaseAdapter,bucketAdapter} from '../netlify/lib/storage.mjs';
import worker from '../netlify/generated/worker.mjs';
test('Calendário vincula turmas, permite só ao responsável alterar e preserva horários de São Paulo',async()=>{
 const pg=new PGlite();try{
 for(const file of fs.readdirSync('netlify/database/migrations').sort())await pg.exec(fs.readFileSync('netlify/database/migrations/'+file,'utf8'));
 const client={sql:{unsafe:async(q,a)=>(await pg.query(q,a)).rows},pool:{connect:async()=>({query:(q,a)=>pg.query(q,a),release(){}})}};
 const env={DB:databaseAdapter(client),BUCKET:bucketAdapter({set:async()=>{},get:async()=>null,delete:async()=>{}})};
 const browser=()=>{let cookie='';return async(path,body)=>{const r=await worker.fetch(new Request('https://edu.test/api/'+path,{method:body?'POST':'GET',headers:{Origin:'https://edu.test',Cookie:cookie,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})}),env);if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];return {status:r.status,data:await r.json()};};};
 const t1=browser(),t2=browser(),student=browser(),other=browser();
 for(const [b,name,role] of [[t1,'T1','teacher'],[t2,'T2','teacher'],[student,'S','student'],[other,'O','student']])assert.equal((await b('register',{name,email:name+'@example.test',password:'calendar-test-123',role})).status,201);
 const a=(await t1('classes',{title:'Português',subject:'Português'})).data.classes[0],b=(await t2('classes',{title:'Inglês',subject:'Inglês'})).data.classes[0];
 await student('join',{code:a.code});await student('join',{code:b.code});
 const lesson=(await t1('lessons',{classId:a.id,title:'Divisão',content:'Conteúdo privado até a aula começar.'})).data.lessons[0];
 const payload={classId:a.id,lessonId:lesson.id,title:'Aula noturna',date:'2026-12-17',time:'23:30',duration:90,requestId:'event-a'};
 let r=await t1('schedule-save',payload);assert.equal(r.status,200,JSON.stringify(r.data));assert.equal(r.data.schedule[0].starts_at,'2026-12-18T02:30:00.000Z');assert.equal(r.data.schedule[0].ends_at,'2026-12-18T04:00:00.000Z');
 assert.equal((await t1('schedule-save',payload)).data.schedule.length,1);
 assert.equal((await t2('schedule-save',{...payload,classId:b.id,lessonId:'',requestId:'event-b'})).status,200);
 r=await student('state');assert.equal(r.data.schedule.length,2);assert.equal(r.data.lessons.length,2);assert.equal((await other('state')).data.schedule.length,0);
 assert.equal((await student('schedule-save',payload)).status,403);
 assert.equal((await t2('schedule-save',{...payload,id:'event-a'})).status,403);
 assert.equal((await t1('schedule-save',{...payload,lessonId:'not-owned',requestId:'bad-lesson'})).status,404);
 for(const change of [{date:'2026-02-31'},{time:'24:30'},{duration:0}])assert.equal((await t1('schedule-save',{...payload,...change,requestId:'invalid'})).status,400);
 r=await t1('schedule-save',{...payload,id:'event-a',date:'2026-12-19',time:'19:00'});assert.equal(r.status,200);assert.equal((await student('state')).data.schedule.find(e=>e.id==='event-a').starts_at,'2026-12-19T22:00:00.000Z');
 assert.equal((await student('schedule-delete',{id:'event-a',confirmation:'CANCELAR'})).status,403);
 assert.equal((await t2('schedule-delete',{id:'event-a',confirmation:'CANCELAR'})).status,403);
 assert.equal((await t1('schedule-delete',{id:'event-a'})).status,400);
 assert.equal((await t1('schedule-delete',{id:'event-a',confirmation:'CANCELAR'})).status,200);assert.equal((await student('state')).data.schedule.length,1);
 for(const user of [t1,student]){r=await user('preferences',{preferences:{scale:1.2,large:true,simple:true,reduced:true,audio:true,mascot:'growing',mascotStage:'adult',rewards:false}});assert.equal(r.status,200);for(const key of ['large','simple','reduced','audio'])assert.equal(r.data.user.prefs[key],true);assert.equal(r.data.user.prefs.mascotStage,'adult');}
 await t2('delete-account',{password:'calendar-test-123',confirmation:'EXCLUIR'});assert.equal((await student('state')).data.schedule.length,0);
 }finally{await pg.close();}
});
