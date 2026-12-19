import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
function setup(){
 const calls=[],field={type:'text',value:'',focus(){},form:{requestSubmit(){field.submitted=(field.submitted||0)+1;}}};
 const listeners=[];
 const c=vm.createContext({data:{user:{id:'teacher',role:'teacher'},classes:[]},page:'home',workspaceMessage:'',workspaceSources:[],workspaceValidation:'',closeModal(){},document:{addEventListener:(type,fn,capture)=>{listeners.push({type,fn,capture});},querySelector:()=>field,getElementById:()=>field},crypto:{randomUUID:()=> 'same-request'},render(){field.value='';},setEduMood(){},notify(){},api:async(route,body)=>{calls.push({route,body});return {user:{id:'teacher',role:'teacher'},classes:[{...body,id:'class',code:'ABC'}]};},accept:result=>{c.data=result;}});
 vm.runInContext(fs.readFileSync('public/class-flow.js','utf8')+'\n'+fs.readFileSync('public/edu-experience.js','utf8'),c);
 c.eduControlIntent=()=>null;
 return {c,calls,field,listeners,draft:()=>vm.runInContext('classDraft',c)};
}
test('Texto confirma a turma com os mesmos termos da interface e impede criação duplicada',async()=>{
 for(const command of ['confirmar criação','Confirmar a criação.','Edu, confirmar criação, por favor','salvar','enviar','prosseguir','continuar','pode criar','sim','confirmar criação e enviar']){
  const {c,calls,draft}=setup();c.beginClassConversation();
  c.handleClassMessage('Turma de teste');c.handleClassMessage('Matemática');
  assert.equal(calls.length,0);
  c.handleClassMessage(command);c.handleClassMessage(command);
  assert.equal(calls.length,1,command);assert.equal(draft().saving,true);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(draft(),null);assert.equal(calls[0].route,'classes');assert.equal(calls[0].body.title,'Turma de teste');assert.equal(calls[0].body.subject,'Matemática');assert.match(c.workspaceMessage,/criada/);
 }
});
test('Perguntas e dados incompletos não confirmam; corrigir e cancelar são ações',()=>{
 const {c,calls,draft}=setup();c.beginClassConversation();
 c.handleClassMessage('salvar');assert.equal(draft().title,'');assert.equal(calls.length,0);
 c.handleClassMessage('Turma teste');c.handleClassMessage('prosseguir');assert.equal(draft().subject,'');
 c.handleClassMessage('História');c.handleClassMessage('Como confirmar criação?');c.handleClassMessage('Não confirmar criação');assert.equal(calls.length,0);
 c.handleClassMessage('corrigir dados');assert.equal(draft().title,'');assert.equal(draft().subject,'');
 c.handleClassMessage('Cancelar.');assert.equal(draft(),null);assert.equal(calls.length,0);
});
test('Confirmação falada executa diretamente e prosseguir envia um dado já ditado',async()=>{
 const {c,calls,field,draft}=setup();c.beginClassConversation();
 field.value='Turma teste';assert.equal(c.receiveEduSpeech('prosseguir','workspace-chat'),true);assert.equal(field.submitted,1);assert.equal(calls.length,0);
 c.handleClassMessage('Turma teste');c.handleClassMessage('Ciências');
 assert.equal(c.receiveEduSpeech('confirmar criação','workspace-chat'),true);
 assert.equal(calls.length,1);await new Promise(resolve=>setImmediate(resolve));assert.equal(draft(),null);
});
test('Voltar à conversa navega por texto e voz, sem confundir perguntas nem salvar rascunhos',()=>{
 const {c,calls,listeners,draft}=setup();
 for(const text of ['voltar à conversa','voltar à conversa principal','voltar à conversa com Edu','Edu, voltar à conversa com o Edu','quero voltar para a conversa principal','fechar acessibilidade']){
  c.page='preferences';assert.equal(c.receiveEduSpeech(text,'workspace-chat'),true,text);assert.equal(c.page,'home');
 }
 for(const text of ['Como voltar à conversa?','O aluno pediu para voltar à conversa','Explique o que é conversa'])assert.equal(c.eduNavigationIntent(text),null,text);
 c.beginClassConversation();c.handleClassMessage('Turma teste');c.page='preferences';
 c.FormData=class{get(){return 'voltar à conversa principal';}};
 const capture=listeners.find(l=>l.type==='submit'&&l.capture).fn;let stopped=false;
 capture({target:{id:'workspace-chat-form',getAttribute:()=>'workspace-chat-form'},preventDefault(){},stopImmediatePropagation(){stopped=true;}});
 assert.equal(c.page,'home');assert.equal(stopped,true);assert.equal(draft().title,'Turma teste');assert.equal(calls.length,0);
});
test('Enviar uma pergunta já ditada não confirma a turma',()=>{
 const {c,calls,field}=setup();c.beginClassConversation();c.handleClassMessage('Turma teste');c.handleClassMessage('História');
 field.value='Como confirmar criação?';c.receiveEduSpeech('enviar','workspace-chat');assert.equal(field.submitted,1);assert.equal(calls.length,0);
});
