import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
function context(){const calls=[],notes=[],listeners=[],group={id:'a',title:'6A',subject:'Português'},other={id:'b',title:'6B',subject:'Inglês'};
 const field={value:'',focus(){},textContent:'Resposta da agenda',form:{requestSubmit(){field.submitted=true;}}};
 const c=vm.createContext({Intl,Date,document:{addEventListener:(type,fn,capture)=>listeners.push({type,fn,capture}),querySelector:()=>field,getElementById:()=>field},data:{user:{id:'teacher',role:'teacher'},classes:[group,other],lessons:[],schedule:[]},prefs:{audio:false},page:'home',workspaceMessage:'',workspaceSources:[],workspaceValidation:'',crypto:{randomUUID:()=> 'request'},render(){field.value='';},closeModal(){},notify:s=>notes.push(s),speak:s=>calls.push({speech:s}),esc:s=>String(s).replaceAll('<','&lt;'),button:()=>'',head:()=>'',classDraft:null,api:async(route,body)=>{calls.push({route,body});return c.data;},accept:r=>{c.data=r;}});
 for(const p of ['preference-commands.js','calendar.js','edu-tasks.js'])vm.runInContext(fs.readFileSync('public/'+p,'utf8'),c);
 return {c,calls,notes,field,listeners,task:()=>vm.runInContext('eduTaskDraft',c)};
}
test('Todas as preferências do painel reconhecem ativar e desativar, com os rótulos da interface',()=>{
 const {c}=context();
 for(const [label,key] of [['Controles e áreas de toque maiores','large'],['Organização visual mais simplificada','simple'],['Reduzir movimentos','reduced'],['Ler resultados de busca em voz alta','audio'],['Conquistas individuais','rewards']]){
  assert.equal(c.eduPreferenceIntent('Edu, ative '+label).preferences[key],true,label);assert.equal(c.eduPreferenceIntent('desative '+label).preferences[key],false,label);assert.equal(c.eduPreferenceIntent('Como ativar '+label+'?'),null,label);
 }
 assert.equal(c.eduPreferenceIntent('reduzir movimentos').preferences.reduced,true);
 assert.equal(c.eduPreferenceIntent('ocultar o camaleão').preferences.mascot,'hidden');
 assert.equal(c.eduPreferenceIntent('mude o estilo do camaleão para adulto').preferences.mascotStage,'adult');
});
test('Comandos passam pelo controlador real, persistem a preferência e aplicam as classes visuais',async()=>{
 const {c,calls,field}=context();
 c.api=async(route,body)=>{calls.push({route,body});return {...c.data,user:{...c.data.user,prefs:body.preferences}};};c.accept=r=>{c.data=r;c.prefs=r.user.prefs;};
 vm.runInContext(fs.readFileSync('public/edu-experience.js','utf8'),c);
 for(const command of ['ative controles e áreas de toque maiores','ative organização visual mais simplificada','reduzir movimentos','ative ler resultados de busca em voz alta','mude o estilo do camaleão para adulto'])await c.runEduControl(c.eduControlIntent(command));
 for(const key of ['large','simple','reduced','audio'])assert.equal(c.data.user.prefs[key],true);assert.equal(c.prefs.mascotStage,'adult');
 const app=fs.readFileSync('public/app.js','utf8'),start=app.indexOf('function applyPrefs(){'),end=app.indexOf('\napplyPrefs();',start);let scale;
 c.document.body={className:''};c.document.documentElement={style:{setProperty:(key,value)=>{scale=value;}}};vm.runInContext(app.slice(start,end),c);c.applyPrefs();assert.match(c.document.body.className,/large/);assert.match(c.document.body.className,/simple/);assert.match(c.document.body.className,/reduced/);assert.equal(scale,1);
 vm.runInContext(fs.readFileSync('public/compact.js','utf8'),c);assert.match(c.eduAvatar(),/stage-adult/);
 await c.runEduControl(c.eduControlIntent('desative reduzir movimentos'));c.applyPrefs();assert.doesNotMatch(c.document.body.className,/reduced/);
});
test('Datas, horários e calendário respeitam o dia local e oferecem navegação acessível',()=>{
 const {c}=context();assert.equal(c.eduLocalDay('2026-12-18T02:30:00Z'),'2026-12-17');assert.equal(c.eduParseDay('amanhã','2026-12-31'),'2027-01-01');assert.equal(c.eduParseDay('31/02/2026'),'');assert.equal(c.eduParseTime('às 19h30'),'19:30');assert.equal(c.eduParseTime('24:30'),'');
 c.data.schedule=[{id:'e',title:'Português',class_title:'6A',teacher_name:'Professor',starts_at:'2026-12-18T02:30:00Z',ends_at:'2026-12-18T03:30:00Z'}];
 assert.match(c.calendarSummary('2026-12-17'),/23:30/);assert.match(c.calendarView(),/<caption/);assert.match(c.calendarView(),/scope="col"/);
});
test('Materiais pedem a turma correta, guardam o texto e salvam apenas após confirmação',async()=>{
 const {c,calls,task}=context();c.beginEduTask('text','adicione o texto "Revisão" para turma 6A: Conteúdo da revisão');assert.equal(task().classId,'a');assert.equal(task().content,'Conteúdo da revisão');assert.equal(calls.length,0);await c.saveEduTask();assert.equal(calls[0].route,'materials');assert.equal(calls[0].body.classId,'a');assert.equal(calls[0].body.content,'Conteúdo da revisão');
 c.beginEduTask('pdf','adicione PDF para turma desconhecida');assert.equal(c.eduTaskStage(),'class');assert.equal(task().file,null);assert.match(c.eduTaskActions(),/type="file"/);
});
test('Nomes que já começam com Turma ou Aula não exigem repetir a palavra; aula desconhecida pede escolha',()=>{
 const {c,task}=context();c.data.classes=[{id:'a',title:'Turma de verificação',subject:'Português'}];c.data.lessons=[{id:'l',class_id:'a',title:'Aula de verificação'}];
 assert.equal(c.eduMatchClass('mude o horário da Turma de verificação para 20h').length,1);
 c.beginEduTask('pdf','adicione PDF da Aula de verificação para a Turma de verificação');assert.equal(task().classId,'a');assert.equal(task().lessonId,'l');assert.equal(c.eduTaskStage(),'file');
 c.cancelEduTask();c.beginEduTask('pdf','adicione PDF da aula desconhecida para a Turma de verificação');assert.equal(c.eduTaskStage(),'lesson');c.handleEduTaskMessage('1');assert.equal(task().lessonId,'l');assert.equal(c.eduTaskStage(),'file');
});
test('Título e conteúdo de uma aula podem começar com Como, sem serem confundidos com comando',async()=>{
 const {c,calls,task}=context();c.beginEduTask('lesson','criar aula para turma 6A');c.handleEduTaskMessage('Como resolver divisão');c.handleEduTaskMessage('Como dividir 12 objetos em 3 grupos? Forme os grupos.');assert.equal(task().title,'Como resolver divisão');assert.equal(c.eduTaskStage(),'review');await c.saveEduTask();assert.equal(calls[0].route,'lessons');assert.match(calls[0].body.content,/12 objetos/);
});
test('Consultas usam dados da conta e mudança ambígua pede escolha; aluno não altera horário',async()=>{
 const {c,calls,task,notes}=context();assert.equal(c.eduAccountQuery('Edu, qual é o nome da minha turma?'),true);assert.equal(c.eduAccountQuery('quantas turmas tenho cadastradas?'),true);await c.answerEduAccountQuery();assert.match(c.workspaceMessage,/2 turma/);assert.match(c.workspaceMessage,/6A/);
 c.data.schedule=[{id:'one',class_id:'a',class_title:'6A',title:'Português',starts_at:'2026-12-18T22:00:00Z',ends_at:'2026-12-18T23:00:00Z'},{id:'two',class_id:'a',class_title:'6A',title:'Português',starts_at:'2026-12-19T22:00:00Z',ends_at:'2026-12-19T23:00:00Z'}];
 await c.beginEduReschedule('Muda o horário da turma 6A para 20h');assert.equal(task().kind,'schedule-select');c.handleEduTaskMessage('2');assert.equal(task().id,'two');assert.equal(task().time,'20:00');assert.equal(calls.filter(x=>x.route==='schedule-save').length,0);
 c.cancelEduTask();c.data.user.role='student';await c.beginEduReschedule('muda o horário');assert.equal(task(),null);assert.match(notes.at(-1),/Somente o professor/);
});
