import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import {PGlite} from '@electric-sql/pglite';import {databaseAdapter,bucketAdapter} from '../netlify/lib/storage.mjs';import worker from '../netlify/generated/worker.mjs';
test('Presença só é validada pelo professor; mensagens ficam entre os participantes da turma',async()=>{
 const pg=new PGlite();try{
 for(const file of fs.readdirSync('netlify/database/migrations').sort())await pg.exec(fs.readFileSync('netlify/database/migrations/'+file,'utf8'));
 const client={sql:{unsafe:async(q,a)=>(await pg.query(q,a)).rows},pool:{connect:async()=>({query:(q,a)=>pg.query(q,a),release(){}})}};
 const env={DB:databaseAdapter(client),BUCKET:bucketAdapter({set:async()=>{},get:async()=>null,delete:async()=>{}})};
 const browser=()=>{let cookie='';return async(path,body)=>{const r=await worker.fetch(new Request('https://edu.test/api/'+path,{method:body?'POST':'GET',headers:{Origin:'https://edu.test',Cookie:cookie,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})}),env);if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];return {status:r.status,data:await r.json()};};};
 const teacher=browser(),otherTeacher=browser(),student=browser(),peer=browser(),outsider=browser(),actors=[teacher,otherTeacher,student,peer,outsider],ids=[];
 for(let i=0;i<actors.length;i++){const r=await actors[i]('register',{name:'Pessoa '+i,email:'comms'+i+'@example.test',password:'classroom-test-123',role:i<2?'teacher':'student'});assert.equal(r.status,201);ids.push(r.data.user.id);}
 const a=(await teacher('classes',{title:'Turma A',subject:'Português'})).data.classes[0],b=(await otherTeacher('classes',{title:'Turma B',subject:'Inglês'})).data.classes[0];
 await student('join',{code:a.code});await peer('join',{code:a.code});await student('join',{code:b.code});
 await teacher('schedule-save',{classId:a.id,title:'Aula A',date:'2026-12-01',time:'19:00',requestId:'event-a'});
 const attendance={eventId:'event-a',studentId:ids[2],status:'absent'};
 assert.equal((await student('attendance',attendance)).status,403);assert.equal((await otherTeacher('attendance',attendance)).status,403);assert.equal((await teacher('attendance',{...attendance,studentId:ids[4]})).status,403);
 let r=await teacher('attendance',attendance);assert.equal(r.status,200,JSON.stringify(r.data));assert.equal((await student('state')).data.attendance[0].status,'absent');assert.equal((await peer('state')).data.attendance.length,0);
 const message={classId:a.id,eventId:'event-a',recipient:ids[0],message:'Estava presente. Pode verificar minha falta?',requestId:'message-one'};
 assert.equal((await student('messages-send',message)).status,200);assert.equal((await student('messages-send',message)).status,200);assert.equal((await teacher('state')).data.messages.length,1);
 assert.equal((await teacher('message-status')).data.unread,1);assert.equal((await teacher('message-status')).data.unread,1);assert.equal((await student('state')).data.attendance[0].status,'absent');
 const feed=(await teacher('messages-feed')).data;assert.equal(feed.userId,ids[0]);assert.equal(feed.messages.length,1);assert.equal(feed.messages[0].body,message.message);assert.equal(feed.messages[0].read_at,null);assert.equal(feed.unread,1);
 for(const actor of [otherTeacher,peer,outsider])assert.equal((await actor('messages-feed')).data.messages.length,0);
 for(const actor of [otherTeacher,peer,outsider]){assert.equal((await actor('state')).data.messages.length,0);assert.equal((await actor('messages-read',{id:'message-one'})).status,403);}
 assert.equal((await student('messages-read',{id:'message-one'})).status,403);
 assert.equal((await teacher('messages-read',{id:'message-one'})).status,200);assert.equal((await teacher('message-status')).data.unread,0);
 assert.equal((await student('messages-send',{...message,requestId:'bad',recipient:ids[3]})).status,403);
 assert.equal((await teacher('messages-send',{classId:a.id,recipient:ids[4],message:'Não permitido'})).status,403);
 assert.equal((await otherTeacher('messages-send',{classId:a.id,recipient:ids[2],message:'Não permitido'})).status,403);
 r=await teacher('messages-send',{classId:a.id,recipient:ids[2],eventId:'event-a',message:'Conferi e vou corrigir sua presença.',requestId:'reply'});assert.equal(r.status,200);assert.equal((await student('message-status')).data.unread,1);
 await teacher('attendance',{...attendance,status:'present'});r=await student('state');assert.equal(r.data.attendance[0].status,'present');assert.equal(r.data.attendance[0].marked_by,ids[0]);assert.equal(r.data.contacts.length,2);
 await teacher('schedule-delete',{id:'event-a',confirmation:'CANCELAR'});assert.equal((await student('state')).data.attendance.length,0);assert.equal((await student('state')).data.messages.find(m=>m.id==='message-one').event_id,null);
 await teacher('delete-account',{password:'classroom-test-123',confirmation:'EXCLUIR'});r=await student('state');assert.equal(r.status,200);assert.equal(r.data.messages.length,0);assert.equal(r.data.classes.length,1);
 }finally{await pg.close();}
});
