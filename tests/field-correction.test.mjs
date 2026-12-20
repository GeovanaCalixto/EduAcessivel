import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const source=fs.readFileSync('public/edu-experience.js','utf8');
function setup({name='email',type='email',guided=true}={}){
 let submissions=0;const listeners={},notices=[];
 const field={name,type,id:'test-field',value:'',isConnected:true,dispatchEvent(){},focus(){}};
 const form={querySelector:s=>s.includes('password')&&s==='input[type=password]'?type==='password'?field:null:type==='password'?null:field,reportValidity:()=>true,requestSubmit(){submissions++;},contains:f=>f===field};
 const c=vm.createContext({data:null,welcomeStage:'access',guided,document:{addEventListener(t,f,capture){listeners[t+(capture?'capture':'')]=f;},querySelector:s=>s==='dialog[open] form'?null:s==='#auth-form'?form:null,getElementById:()=>field},stash(){},notify:m=>notices.push(m),Event:class{},FormData:class{get(){return 'apagar';}}});
 vm.runInContext(fs.readFileSync('public/assistant-controls.js','utf8')+'\n'+source,c);return {c,field,form,listeners,notices,get submissions(){return submissions;}};
}
test('new complete spoken email replaces old email even when local part is spelled',()=>{
 const {c}=setup();
 for(const next of ['gilteste2026 arroba gmail ponto com','g i l arroba gmail ponto com','gilteste2026@gmail.com'])assert.equal(c.eduEmailDictation(next,'gilteste@gmail.com',true),next.startsWith('g i')?'gil@gmail.com':'gilteste2026@gmail.com');
 let value='';for(const chunk of ['G minúsculo','i','l','arroba','gmail ponto com'])value=c.eduEmailDictation(chunk,value,true);assert.equal(value,'gil@gmail.com');
});
test('guided register/login supports correction inline, clear and subsequent replacement without submitting',()=>{
 const state=setup();const {c,field}=state;field.value='gilteste@gmail.com';
 c.eduGuidedValue('corrigir para gilteste2026 arroba gmail ponto com',true);assert.equal(field.value,'gilteste2026@gmail.com');
 c.eduGuidedValue('apagar',true);assert.equal(field.value,'');
 c.eduGuidedValue('G maiúsculo',true);c.eduGuidedValue('i minúsculo',true);assert.equal(field.value,'Gi');
 c.eduGuidedValue('corrigir',false);assert.equal(field.value,'');c.eduGuidedValue('gilteste2026 arroba gmail ponto com',true);assert.equal(field.value,'gilteste2026@gmail.com');assert.equal(state.submissions,0);
});
test('case modifiers are executed across names and class fields, while explanatory questions stay intact',()=>{
 const {c}=setup();
 for(const [raw,want] of [['S maiúsculo A L A. A maiúsculo','Sala A'],['Sala A maiúsculo','Sala A'],['S maiúsculo a minúsculo l minúsculo a minúsculo espaço A maiúsculo','Sala A'],['esse maiúsculo a l a','Sala'],['G maiúsculo e o v a n a','Geovana'],['A minúsculo','a'],['Explique o que é S maiúsculo.','Explique o que é S maiúsculo.'],['A escola e o professor.','A escola e o professor.']])assert.equal(c.eduSpelledText(raw),want,raw);
 assert.equal(c.eduTextDictation('A maiúsculo','Sala ',true),'Sala A');
});
test('conventional form and guided password can be cleared without repeating or replacing the secret',()=>{
 for(const guided of [true,false]){
  const state=setup({name:'password',type:'password',guided});state.field.value='never-repeat-this-value';
  assert.equal(state.c.receiveEduSpeech('apagar a senha','entry-chat'),true);assert.equal(state.field.value,'');
  state.field.value='secret';assert.equal(state.c.receiveEduSpeech('corrigir senha para outra senha','entry-chat'),true);assert.equal(state.field.value,'secret');assert.equal(state.submissions,0);assert.doesNotMatch(state.notices.join(' '),/secret|never-repeat/);
 }
});
test('direct dictation consumes edits, preserves final-result deduplication and handles letter fragments',()=>{
 const state=setup({name:'title',type:'text',guided:false});const {c,field}=state;let recognition;
 Object.assign(c,{window:{SpeechRecognition:class{constructor(){recognition=this;}start(){}stop(){}}},stopNaturalVoice(){}});
 c.document.querySelectorAll=()=>[];
 vm.runInContext(fs.readFileSync('public/dictation.js','utf8')+'\nannounceDictation=()=>{};',c);
 c.startDirectDictation(field.id);const result=t=>Object.assign([{transcript:t}],{isFinal:true});let results=[];
 const say=t=>{results.push(result(t));recognition.onresult({resultIndex:results.length-1,results});};
 say('Sala errada');say('corrigir');say('S maiúsculo');say('a minúsculo');say('l minúsculo');say('a minúsculo');assert.equal(field.value,'Sala');
 say('corrigir para S maiúsculo A L A. A maiúsculo');assert.equal(field.value,'Sala A');
 recognition.onresult({resultIndex:results.length-1,results});assert.equal(field.value,'Sala A');
 say('apagar');assert.equal(field.value,'');
});
test('class creation normalizes case instructions before storing the title',()=>{
 const {c}=setup();Object.assign(c,{render(){},workspaceMessage:'',data:{user:{role:'teacher'}}});
 vm.runInContext(fs.readFileSync('public/class-flow.js','utf8')+"\nclassDraft={title:'',subject:'',saving:false};announceEdu=()=>{};",c);
 c.handleClassMessage('S maiúsculo A L A. A maiúsculo');assert.equal(vm.runInContext('classDraft.title',c),'Sala A');
});
test('edit intents do not swallow deletion of a class or explanatory content',()=>{
 const {c}=setup();for(const text of ['apagar turma','excluir turma','corrigir dados','Explique maiúsculo e minúsculo','Como apagar o e-mail?'])assert.equal(c.eduFieldEditIntent(text),null,text);
});
