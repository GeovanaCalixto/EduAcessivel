import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';
function context(role='teacher'){
 const calls=[],notices=[],announcer={textContent:''};
 const c=vm.createContext({Intl,Date,document:{hidden:false,addEventListener(){},querySelector:s=>s==='#announcer'?announcer:s==='.edu-response'?{innerText:'Resposta acessível'}:null,getElementById:()=>({value:'',focus(){}})},data:{user:{id:role==='teacher'?'T':'S',role},classes:[{id:'C',owner:'T',title:'Turma A',subject:'Português'}],lessons:[],schedule:[{id:'E',class_id:'C',class_title:'Turma A',title:'Aula teste',starts_at:'2026-12-01T22:00:00Z',ends_at:'2026-12-01T23:00:00Z'}],members:role==='teacher'?[{id:'S',name:'Ana Silva',class_id:'C'}]:[],contacts:role==='teacher'?[{id:'S',name:'Ana Silva',class_id:'C',role:'student'}]:[{id:'T',name:'Professor',class_id:'C',role:'teacher'}],attendance:[],messages:[]},prefs:{audio:false},page:'home',workspaceMessage:'',workspaceSources:[],workspaceValidation:'',classDraft:null,crypto:{randomUUID:()=> 'request'},render(){},closeModal(){},notify:s=>notices.push(s),speak(){},esc:s=>String(s).replaceAll('<','&lt;').replaceAll('>','&gt;'),head:()=>'',button:s=>'<button>'+s+'</button>',api:async(route,body)=>{calls.push({route,body});if(route==='message-status')return {unread:1,latestId:'M'};return c.data;},accept:r=>{c.data=r;}});
 for(const file of ['preference-commands.js','calendar.js','edu-tasks.js','classroom-comms.js'])vm.runInContext(fs.readFileSync('public/'+file,'utf8'),c);
 return {c,calls,notices,task:()=>vm.runInContext('eduTaskDraft',c)};
}
test('Depois da aula, sem marcação é falta; antes dela é agendada; só registro docente muda a situação',()=>{
 const {c}=context('student'),event=c.data.schedule[0];assert.match(c.eduAttendanceStatus(event,'S',Date.parse('2026-12-02T00:00Z')),/^Falta — presença não registrada/);assert.match(c.eduAttendanceStatus(event,'S',Date.parse('2026-11-30T00:00Z')),/^Aula agendada/);
 assert.match(c.eduCalendarAttendance(event),/Avisar professor/);c.data.attendance=[{event_id:'E',student:'S',status:'present'}];assert.match(c.eduAttendanceStatus(event,'S'),/^Presente/);assert.doesNotMatch(c.eduCalendarAttendance(event),/Avisar professor/);
});
test('Mensagem ao professor tem destino e texto revisados; envio usa o destinatário vinculado',async()=>{
 const {c,calls,task}=context('student');c.beginEduCommsTask('message','Envie uma mensagem pro professor falando Eu estava presente, pode verificar a falta?');assert.equal(c.eduTaskStage(),'review');assert.equal(task().recipient,'T');assert.match(c.eduTaskPrompt(),/Eu estava presente/);assert.equal(calls.length,0);await c.saveEduTask();assert.equal(calls[0].route,'messages-send');assert.equal(calls[0].body.recipient,'T');assert.equal(calls[0].body.classId,'C');
});
test('Professor pode marcar presença pela conversa e aluno não pode validar a si mesmo',async()=>{
 const {c,calls,task}=context();c.beginEduCommsTask('attendance','marque presença para Ana Silva na turma A');assert.equal(task().eventId,'E');assert.equal(task().studentId,'S');assert.equal(c.eduTaskStage(),'review');await c.saveEduTask();assert.equal(calls[0].route,'attendance');assert.equal(calls[0].body.status,'present');
 const student=context('student');student.c.beginEduCommsTask('attendance','marque minha presença');assert.equal(student.task(),null);assert.match(student.notices.at(-1),/professor valida/);
});
test('Caixa postal e pendências são reconhecidas; aviso não marca mensagem como lida',async()=>{
 const {c,calls,notices}=context('student');for(const text of ['abrir minha caixa','abri mensagens','tem mensagens pendentes?','tem uma mensagem para mim?'])assert.equal(c.eduClassroomRequest(text),'mailbox',text);
 await c.pollEduMessages();assert.equal(calls[0].route,'message-status');assert.equal(calls.some(x=>x.route==='messages-read'),false);assert.match(notices[0],/mensagem/);assert.match(c.eduMessagesButton(),/1 não lidas/);
 c.data.messages=[{id:'M',sender:'T',recipient:'S',sender_name:'Professor',recipient_name:'Ana',class_id:'C',class_title:'Turma A',body:'<script>alert(1)</script>',created:'2026-12-18T00:00:00Z',read_at:null}];assert.match(c.mailboxView(),/&lt;script&gt;/);assert.doesNotMatch(c.mailboxView(),/<script>/);await c.openEduMessage('M');assert.equal(calls.at(-1).route,'messages-read');
});
test('Uma pergunta usada como texto da mensagem é conteúdo para o professor, não consulta à caixa',()=>{
 const {c,task}=context('student');c.beginEduCommsTask('message');assert.equal(c.eduTaskStage(),'message');c.handleEduWorkspaceMessage('Tem mensagens para mim?');assert.equal(task().message,'Tem mensagens para mim?');assert.equal(c.eduTaskStage(),'review');
});
test('Nomes citados no corpo da mensagem não mudam o destinatário; nome desconhecido pede escolha',()=>{
 const {c,task}=context();c.data.contacts.push({id:'J',name:'João Souza',class_id:'C',role:'student'});c.beginEduCommsTask('message','Envie mensagem para João Souza falando Ana Silva estava na aula');assert.equal(task().recipient,'J');c.cancelEduTask();c.beginEduCommsTask('message','Envie mensagem para Carlos falando Ana Silva estava na aula');assert.equal(task().recipient,'');assert.equal(c.eduTaskStage(),'recipient');c.cancelEduTask();c.beginEduCommsTask('message','Envie mensagem para professor da turma desconhecida falando Olá');assert.equal(c.eduTaskStage(),'class');
});
test('Aviso pode ser ouvido quando escolhido; contagem repetida não fala outra vez nem marca como lida',()=>{
 const {c,calls}=context('student'),spoken=[];c.speak=text=>spoken.push(text);c.data.user.prefs={audio:true};c.data.messages=[{id:'M',recipient:'S',sender:'T',read_at:null}];c.eduUpdateMailboxState(c.data);c.eduUpdateMailboxState(c.data);assert.equal(spoken.length,1);assert.match(spoken[0],/mensagem/);assert.equal(calls.length,0);
});
test('Sair fecha a janela anterior e limpa o rascunho e os dados da caixa',async()=>{
 const {c,task}=context('student');let closed=false;const dialog={innerHTML:'dados privados'};c.closeModal=()=>{closed=true;};const original=c.document.querySelector;c.document.querySelector=s=>s==='#modal'?dialog:original(s);c.endDictation=()=>{};c.stopNaturalVoice=()=>{};for(const key of ['workspaceHistory','workspaceHistoryContext','workspaceBusy','workspaceFollowLive','workspaceStudyMode','entryMessage','draft','chat','welcomeStage'])c[key]=null;
 vm.runInContext(fs.readFileSync('public/assistant-controls.js','utf8'),c);c.beginEduCommsTask('message');await c.executeAssistantControl({action:'logout'});assert.equal(closed,true);assert.equal(dialog.innerHTML,'');assert.equal(c.data,null);assert.equal(task(),null);
});
