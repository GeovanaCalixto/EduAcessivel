import {test} from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import vm from 'node:vm';import {makePdf} from './pdf-fixture.mjs';
function setup(){const calls=[],listeners=[],field={value:'',focus(){},textContent:'Resposta'},c=vm.createContext({document:{addEventListener:(type,fn)=>listeners.push({type,fn}),querySelector:()=>field,getElementById:()=>field},data:{user:{id:'T',role:'teacher'},classes:[{id:'1',title:'Turma 1'},{id:'2',title:'Turma 2'}],lessons:[],materials:[],files:[]},prefs:{audio:false},page:'home',workspaceMessage:'',workspaceSources:[],workspaceValidation:'',workspaceBusy:false,classDraft:null,crypto:{randomUUID:()=> 'request'},render(){},closeModal(){},notify(){},speak(){},esc:s=>String(s).replaceAll('<','&lt;').replaceAll('>','&gt;'),button:s=>'<button>'+s+'</button>',head:()=>'',btoa:s=>Buffer.from(s,'binary').toString('base64'),api:async(route,body)=>{calls.push({route,body});return route==='library-query'?{message:'Conteúdo da turma escolhida.',sources:[{title:'Apostila da turma '+body.classId}]}:c.data;},accept:r=>{c.data=r;}});
 for(const file of ['preference-commands.js','calendar.js','edu-tasks.js','library-controls.js','pdf-upload.js'])vm.runInContext(fs.readFileSync('public/'+file,'utf8'),c);
 return {c,calls,listeners,task:()=>vm.runInContext('eduTaskDraft',c)};
}
test('PDF sozinho é suficiente; turma 2 e complemento opcional chegam no envio correto',async()=>{
 const {c,calls,listeners,task}=setup();c.beginEduTask('pdf','Quero adicionar PDF para Turma 2');assert.equal(task().classId,'2');
 const bytes=makePdf(['Divisao por grupos']),file={name:'aula.pdf',size:bytes.length,arrayBuffer:async()=>Uint8Array.from(bytes).buffer};
 for(const l of listeners.filter(x=>x.type==='change'))await l.fn({target:{id:'edu-task-file',files:[file]}});
 assert.equal(c.eduTaskStage(),'review');assert.match(c.eduTaskActions(),/Texto complementar/);assert.doesNotMatch(c.eduTaskActions(),/id="edu-pdf-supplement"[^>]*required/);
 await c.saveEduTask();assert.equal(calls[0].route,'pdf-upload');assert.equal(calls[0].body.classId,'2');assert.equal(calls[0].body.supplement,'');assert.ok(calls[0].body.base64);
 c.beginEduTask('pdf','adicione PDF para Turma 1');for(const l of listeners.filter(x=>x.type==='change'))await l.fn({target:{id:'edu-task-file',files:[file]}});for(const l of listeners.filter(x=>x.type==='input'))l.fn({target:{id:'edu-pdf-supplement',value:'Complemento sem ser obrigatório'}});await c.saveEduTask();assert.equal(calls[1].body.supplement,'Complemento sem ser obrigatório');
});
test('Consulta natural usa a biblioteca da turma citada; turma indefinida pede escolha',async()=>{
 const {c,calls,task}=setup();assert.equal(c.handleEduWorkspaceMessage('Na Turma 2 tem algum material sobre divisão?'),true);await new Promise(r=>setImmediate(r));assert.equal(calls[0].route,'library-query');assert.equal(calls[0].body.classId,'2');assert.match(c.workspaceSources[0].title,/turma 2/);
 c.beginEduLibraryQuery('Existe material sobre divisão na turma desconhecida?');assert.equal(c.eduTaskStage(),'class');assert.equal(calls.length,1);c.handleEduTaskMessage('1');await new Promise(r=>setImmediate(r));assert.equal(task(),null);assert.equal(calls[1].body.classId,'1');
});
test('Biblioteca mostra vínculo e filtra as turmas sem exigir complemento textual',()=>{
 const {c}=setup();c.data.files=[{id:'F1',class_id:'1',title:'Apostila Um',filename:'um.pdf',bytes:100,reading_status:'ready'},{id:'F2',class_id:'2',title:'Apostila Dois',filename:'dois.pdf',bytes:100,reading_status:'ready'}];vm.runInContext("libraryClassId='2'",c);const html=c.materials();assert.match(html,/Apostila Dois/);assert.doesNotMatch(html,/Apostila Um/);assert.match(html,/Turma: Turma 2/);assert.match(html,/disponível para o Edu/);
});
