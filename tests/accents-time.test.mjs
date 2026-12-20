import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const experience=fs.readFileSync('public/edu-experience.js','utf8');
function setup(){const c=vm.createContext({document:{addEventListener(){},querySelector:()=>null},notify(){},Event:class{}});vm.runInContext(experience,c);return c;}
test('accent and case instructions produce characters in Portuguese data',()=>{
 const c=setup();for(const [input,expected] of [['e circunflexo','ê'],['ê circunflexo','ê'],['e com acento circunflexo','ê'],['e circunflexo maiúsculo','Ê'],['E maiúsculo com acento circunflexo','Ê'],['a til','ã'],['o com til','õ'],['c cedilha','ç'],['a agudo','á'],['a com acento grave','à'],['a com crase','à'],['P maiúsculo o r t u g u e circunflexo s','Português'],['P maiúsculo o r t u g u ê circunflexo s','Português'],['C maiúsculo i e circunflexo n c i a s','Ciências'],['S maiúsculo A L A. A maiúsculo','Sala A'],['Explique o que é o acento circunflexo.','Explique o que é o acento circunflexo.']])assert.equal(c.eduSpelledText(input),expected,input);
 let value='Portugu';for(const fragment of ['e com acento circunflexo','s'])value=c.eduTextDictation(fragment,value,true);assert.equal(value,'Português');
});
test('spoken times normalize noon, midnight, colon, hours, half hours and period',()=>{
 const c=setup();for(const [input,expected] of [['meio-dia e cinquenta','12:50'],['meio dia e 50','12:50'],['12 dois pontos cinquenta','12:50'],['doze dois pontos cinquenta','12:50'],['às doze e cinquenta','12:50'],['12:50','12:50'],['12h50','12:50'],['dezessete horas e trinta minutos','17:30'],['sete e meia da noite','19:30'],['meia-noite e quinze','00:15'],['às duas da tarde','14:00'],['agendar aula hoje às vinte e três horas e cinquenta e nove','23:59'],['meio-dia','12:00'],['meia noite','00:00'],['sete e um quarto','07:15']])assert.equal(c.eduSpokenTime(input),expected,input);
 for(const bad of ['25 dois pontos cinquenta','12 dois pontos sessenta','24:00','12:99','25h30','amanhã','20/12/2026','Explique meio-dia e cinquenta'])assert.equal(c.eduSpokenTime(bad),'',bad);
 assert.equal(c.eduSpokenTime('doze',true),'12:00');assert.equal(c.eduSpokenTime('12',false),'');
 assert.equal(c.eduSpokenTime('uma da tarde',true),'13:00');
});
test('accent spoken in a later result modifies the last letter without writing the instruction',()=>{
 const c=setup();const field={type:'text',value:'Portugue',dispatchEvent(){}};c.document.getElementById=()=>field;
 assert.equal(c.eduHandleFieldEdit('circunflexo','subject'),true);assert.equal(field.value,'Portuguê');
 field.value='';assert.equal(c.eduHandleFieldEdit('circunflexo','subject'),false);assert.equal(field.value,'');
 field.type='password';field.value='not-to-read';assert.equal(c.eduHandleFieldEdit('agudo','subject'),false);assert.equal(field.value,'not-to-read');
});
test('time input, workspace scheduling and correction use canonical time',()=>{
 const c=setup();
 assert.equal(c.eduTextDictation('meio-dia e cinquenta','',true,{type:'time'}),'12:50');
 const field={type:'time',name:'time',value:'09:00',dispatchEvent(){}};
 assert.equal(c.eduApplyFieldEdit('corrigir para 12 dois pontos cinquenta',field),true);assert.equal(field.value,'12:50');
 c.eduApplyFieldEdit('corrigir para 25 dois pontos sessenta',field);assert.equal(field.value,'12:50');
 vm.runInContext("let eduTaskDraft={kind:'schedule'};function eduTaskStage(){return 'time';}",c);
 assert.equal(c.eduTextDictation('meio-dia e cinquenta','',true,{id:'workspace-chat',type:'text'}),'12:50');
});
test('calendar parser and guided schedule persist the converted time',()=>{
 const c=setup();Object.assign(c,{data:{user:{role:'teacher'},classes:[]},crypto:{randomUUID:()=> 'schedule'},render(){},eduCommandText:s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')});
 vm.runInContext(fs.readFileSync('public/calendar.js','utf8')+'\n'+fs.readFileSync('public/edu-tasks.js','utf8'),c);
 assert.equal(c.eduParseTime('agendar aula hoje ao meio-dia e cinquenta'),'12:50');
 vm.runInContext("eduTaskDraft={kind:'schedule',classId:'class',title:'Português',date:'2026-12-20',time:'',saving:false};renderEduTask=()=>{};",c);
 c.handleEduTaskMessage('12 dois pontos cinquenta');assert.equal(vm.runInContext('eduTaskDraft.time',c),'12:50');
});
test('real speech event path converts accents and time without literal instructions',()=>{
 const c=setup();let recognition;const field={type:'text',value:'',id:'subject',dispatchEvent(){},focus(){}};
 Object.assign(c,{window:{SpeechRecognition:class{constructor(){recognition=this;}start(){}stop(){}}},stopNaturalVoice(){},Event:class{}});
 c.document.getElementById=()=>field;c.document.querySelectorAll=()=>[];
 vm.runInContext(fs.readFileSync('public/dictation.js','utf8')+'\nreceiveEduSpeech=()=>false;announceDictation=()=>{};',c);
 c.startDirectDictation('subject');const result=t=>Object.assign([{transcript:t}],{isFinal:true});
 recognition.onresult({resultIndex:0,results:[result('P maiúsculo o r t u g u e circunflexo s')]});assert.equal(field.value,'Português');
 field.type='time';recognition.onresult({resultIndex:1,results:[result('P maiúsculo o r t u g u e circunflexo s'),result('meio-dia e cinquenta')]});assert.equal(field.value,'12:50');
});
