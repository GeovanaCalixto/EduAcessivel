import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {PGlite} from '@electric-sql/pglite';
import {databaseAdapter,bucketAdapter} from '../netlify/lib/storage.mjs';
import worker from '../netlify/generated/worker.mjs';

test('Tela de exclusão exige confirmação e volta ao início depois do sucesso',async()=>{
 let submitHandler,modal='',calls=0,renders=0,stops=0;
 const submit={disabled:false},error={hidden:true},form={id:'delete-account-form',getAttribute:()=>'delete-account-form',querySelector:s=>s==='[type=submit]'?submit:error,reportValidity:()=>true,reset(){}};
 const c=vm.createContext({document:{addEventListener:(type,fn)=>{if(type==='submit')submitHandler=fn;}},data:{user:{email:'teste@example.test',role:'teacher'}},button:()=>'<button>Excluir minha conta</button>',esc:s=>s,endDictation(){stops++;},stopNaturalVoice(){},openModal:(title,body)=>{modal=body;},closeModal(){},FormData:class{*[Symbol.iterator](){yield ['password','account-test-123'];yield ['confirmation','EXCLUIR'];}},api:async(route,body)=>{calls++;assert.equal(route,'delete-account');assert.equal(body.confirmation,'EXCLUIR');return {ok:true};},render(){renders++;},notify(){}});
 for(const key of ['mailboxOwner','mailboxUnread','mailboxLatest','mailboxMessageId','attendanceEventId','eduTaskDraft','calendarDay','calendarMonth','draft','chat','page','selected','step','authMode','guided','workspaceMessage','workspaceSources','workspaceHistory','workspaceHistoryContext','workspaceBusy','workspaceFollowLive','workspaceStudyMode','workspaceValidation','classDraft','entryMessage','welcomeStage'])c[key]=null;
 vm.runInContext(fs.readFileSync('public/account.js','utf8'),c);
 c.showAccountDeletion();assert.equal(calls,0);assert.match(modal,/type="password"/);assert.match(modal,/type="checkbox"[^>]*required/);assert.match(modal,/Os alunos perderão/);assert.match(modal,/Cancelar/);assert.equal(stops,1);
 let stopped=false;await submitHandler({target:form,preventDefault(){},stopImmediatePropagation(){stopped=true;}});
 assert.equal(calls,1);assert.equal(stopped,true);assert.equal(c.data,null);assert.equal(c.welcomeStage,'welcome');assert.equal(c.authMode,'register');assert.equal(c.step,0);assert.equal(renders,1);
});

test('Exclusão exige senha e confirmação, libera o e-mail e preserva outras contas',async()=>{
 const pg=new PGlite();
 try{
  await pg.exec(fs.readFileSync('netlify/database/migrations/202612150001_initial.sql','utf8'));
 await pg.exec(fs.readFileSync('netlify/database/migrations/202612170001_class_schedule.sql','utf8'));
 await pg.exec(fs.readFileSync('netlify/database/migrations/202612180001_attendance_messages.sql','utf8'));
 await pg.exec(fs.readFileSync('netlify/database/migrations/202612180002_document_text.sql','utf8'));
  const client={sql:{unsafe:async(q,a)=>(await pg.query(q,a)).rows},pool:{connect:async()=>({query:(q,a)=>pg.query(q,a),release(){}})}};
  const objects=new Map(),env={DB:databaseAdapter(client),BUCKET:bucketAdapter({set:async(k,v)=>objects.set(k,v),get:async k=>objects.get(k)||null,delete:async k=>objects.delete(k)})};
  const browser=()=>{let cookie='';return async(path,body)=>{const r=await worker.fetch(new Request('https://edu.test/api/'+path,{method:body?'POST':'GET',headers:{Origin:'https://edu.test',Cookie:cookie,'Content-Type':'application/json'},...(body?{body:JSON.stringify(body)}:{})}),env);if(r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0];return {status:r.status,data:await r.json()};};};
  const teacher=browser(),student=browser(),secondSession=browser(),unrelated=browser(),anonymous=browser();
  const password='account-test-123';
  const register=async(b,name,role)=>{const r=await b('register',{name,email:name+'@example.test',password,role});assert.equal(r.status,201);return r.data.user.id;};
  const owner=await register(teacher,'teacher','teacher'),uid=await register(student,'student','student'),otherId=await register(unrelated,'other','student');
  assert.equal((await secondSession('login',{email:'student@example.test',password})).status,200);
  const c=(await teacher('classes',{title:'Turma de teste',subject:'Matemática'})).data.classes[0];
  await pg.query('INSERT INTO enrollments VALUES($1,$2),($1,$3)',[c.id,uid,otherId]);
  await pg.query('INSERT INTO lessons VALUES($1,$2,$3,$4,$5,$6,$7,$8)',['lesson',c.id,'Aula','','','live','','']);
  await pg.query('INSERT INTO help VALUES($1,$2,$3,$4,$5,$6,$7)',['h1','lesson',uid,'Dúvida','sent','','now']);
  await pg.query('INSERT INTO help VALUES($1,$2,$3,$4,$5,$6,$7)',['h2','lesson',otherId,'Outra dúvida','sent','','now']);
  await pg.query('INSERT INTO submissions VALUES($1,$2,$3,$4,$5,$6)',['s1','lesson',uid,'Resposta','answered','now']);
  await pg.query('INSERT INTO creation_requests VALUES($1,$2,$3)',['request',owner,c.id]);
  await pg.query('INSERT INTO live_context VALUES($1,$2,$3,$4)',['live','lesson','Contexto','now']);
  await pg.query('INSERT INTO study_profiles VALUES($1,$2,$3,$4,$5)',[uid,'6','Matemática',12,'young']);
  await pg.query('INSERT INTO ai_usage VALUES($1,$2,$3)',[uid,'day',1]);
  const pdf={title:'PDF',filename:'test.pdf',base64:Buffer.from('%PDF-1.4\ntest').toString('base64')};
  assert.equal((await student('personal-pdf',pdf)).status,200);
  assert.equal((await teacher('pdf-upload',{...pdf,classId:c.id})).status,200);
  assert.equal(objects.size,2);
  const payload={confirmation:'EXCLUIR',password};
  assert.equal((await anonymous('delete-account',payload)).status,401);
  assert.equal((await student('delete-account')).status,404);
  assert.equal((await student('delete-account',{password})).status,400);
  assert.equal((await student('delete-account',{...payload,password:'wrong'})).status,403);
  assert.equal(objects.size,2);assert.equal((await student('state')).status,200);
  assert.equal((await student('delete-account',{...payload,userId:otherId})).status,200);
  assert.equal((await student('state')).status,401);assert.equal((await secondSession('state')).status,401);
  assert.equal(objects.size,1);assert.equal((await teacher('state')).data.classes.length,1);
  assert.equal((await unrelated('state')).data.help.length,1);
  for(const table of ['sessions','study_profiles','ai_usage','personal_documents','events'])assert.equal((await pg.query(`SELECT count(*)::int AS n FROM ${table} WHERE user_id=$1`,[uid])).rows[0].n,0);
  assert.equal((await student('register',{name:'Novo professor',email:'student@example.test',password,role:'teacher'})).status,201);
  assert.equal((await student('state')).data.classes.length,0);
  assert.equal((await teacher('delete-account',payload)).status,200);
  assert.equal(objects.size,0);assert.equal((await unrelated('state')).status,200);
  assert.equal((await unrelated('state')).data.classes.length,0);
  for(const table of ['classes','lessons','enrollments','help','submissions','documents','live_context','creation_requests'])assert.equal((await pg.query(`SELECT count(*)::int AS n FROM ${table}`)).rows[0].n,0,table);
 }finally{await pg.close();}
});
