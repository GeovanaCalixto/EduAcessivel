import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const context=vm.createContext({document:{addEventListener(){}},esc:s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))});
vm.runInContext(fs.readFileSync('public/assistant-controls.js','utf8')+'\n'+fs.readFileSync('public/edu-experience.js','utf8'),context);
const intent=s=>context.eduControlIntent(s);
test('Ditado ignora resultados provisórios, repetidos e sessões encerradas sem perder letras repetidas intencionais',()=>{
 let recognition,writes=0;
 const field={type:'email',value:'',dispatchEvent(){writes++;},focus(){}};
 const c=vm.createContext({document:{addEventListener(){},getElementById:()=>field,querySelectorAll:()=>[]},window:{SpeechRecognition:class{constructor(){recognition=this;}start(){}stop(){}}},stopNaturalVoice(){},notify(){},Event:class{},eduEmailDictation:context.eduEmailDictation});
 vm.runInContext(fs.readFileSync('public/dictation.js','utf8')+'\nannounceDictation=()=>{};',c);
 c.startDirectDictation('email');
 const result=(text,isFinal=true)=>Object.assign([{transcript:text}],{isFinal});
 recognition.onresult({resultIndex:0,results:[result('G minúsculo',false)]});assert.equal(field.value,'');
 recognition.onresult({resultIndex:0,results:[result('G minúsculo')]});assert.equal(field.value,'g');
 recognition.onresult({resultIndex:0,results:[result('G minúsculo')]});assert.equal(field.value,'g');assert.equal(writes,1);
 recognition.onresult({resultIndex:0,results:[result('G minúsculo'),result('g minúsculo'),result('i')]});assert.equal(field.value,'ggi');assert.equal(writes,3);
 c.endDictation();recognition.onresult({resultIndex:3,results:[result('g'),result('g'),result('i'),result('o')]});assert.equal(field.value,'ggi');
});
test('E-mail ditado preserva caixa explícita, símbolos e fragmentos sem alterar texto comum',()=>{
 const parse=context.eduEmailDictation;
 assert.equal(parse('G minúsculo i o arroba gmail ponto com'),'gio@gmail.com');
 assert.equal(parse('G minúsculo, i, o, arroba gmail ponto com.'),'gio@gmail.com');
 assert.equal(parse('G maiúsculo i minúsculo O maiúsculo arroba exemplo ponto com'),'GiO@exemplo.com');
 assert.equal(parse('gê minúsculo underline jota hífen dois arroba exemplo ponto com'),'g_j-2@exemplo.com');
 assert.equal(parse('G de forma arroba exemplo ponto com'),'g@exemplo.com');
 let value='';for(const chunk of ['G minúsculo','i','o','arroba','gmail ponto com'])value=parse(chunk,value,true);
 assert.equal(value,'gio@gmail.com');
 assert.equal(parse('Meu e-mail é novo arroba exemplo ponto com',value,true),'novo@exemplo.com');
 assert.equal(parse('Outro.Email+Tag@exemplo.com',value,true),'Outro.Email+Tag@exemplo.com');
 assert.equal(parse('exemplo ponto com','gio@',true),'gio@exemplo.com');
});
test('Soletração por voz chega ao campo de e-mail no cadastro e aguarda enviar',()=>{
 let submits=0;const input={name:'email',type:'email',value:'',dispatchEvent(){}};
 const form={querySelector:()=>input,reportValidity:()=>true,requestSubmit(){submits++;}};
 const c=vm.createContext({data:null,welcomeStage:'access',guided:true,document:{addEventListener(){},querySelector:()=>form},stash(){},notify(){},Event:class{}});
 vm.runInContext(fs.readFileSync('public/edu-experience.js','utf8'),c);
 c.eduGuidedValue('G maiúsculo',true);c.eduGuidedValue('i',true);c.eduGuidedValue('arroba',true);c.eduGuidedValue('exemplo ponto com',true);
 assert.equal(input.value,'Gi@exemplo.com');assert.equal(submits,0);
 c.eduGuidedValue('enviar',true);assert.equal(submits,1);assert.equal(input.value,'Gi@exemplo.com');
});
test('Envio do chat aplica a preferência antes de qualquer resposta da IA',async()=>{
 for(const role of [null,'student','teacher']){
  let listener,called=0,applied=0,prevented=false,stopped=false;
  const c=vm.createContext({data:role?{user:{role}}:null,prefs:{scale:1,contrast:false},workspaceSources:[],document:{addEventListener:(type,fn,capture)=>{if(type==='submit'&&capture)listener=fn;},querySelector:()=>null},FormData:class{get(){return 'ative o modo de alto contraste';}},stash(){},applyPrefs(){applied++;},render(){},notify(){},api:async(route,body)=>{called++;assert.equal(route,'preferences');return {user:{role,prefs:body.preferences}};},accept:result=>{c.data=result;c.prefs=result.user.prefs;applied++;}});
  vm.runInContext(fs.readFileSync('public/assistant-controls.js','utf8')+'\n'+fs.readFileSync('public/edu-experience.js','utf8'),c);
  listener({target:{id:role?'workspace-chat-form':'entry-chat-form',getAttribute:()=>role?'workspace-chat-form':'entry-chat-form'},preventDefault(){prevented=true;},stopImmediatePropagation(){stopped=true;}});
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(c.prefs.contrast,true,role||'login');assert.equal(prevented,true);assert.equal(stopped,true);assert.equal(applied,1);assert.equal(called,role?1:0);
 }
});
test('Comandos explícitos em português funcionam antes e depois do login',()=>{
 for(const text of ['quero ativar o modo alto contraste','Ative alto contraste','Quero usar modo contraste, por favor'])assert.equal(intent(text).preferences.contrast,true,text);
 assert.equal(intent('quero desativar o modo alto contraste').preferences.contrast,false);
 assert.equal(intent('ativar modo contraste').preferences.contrast,true);
 assert.equal(intent('Edu, aumenta a letra').action,'font-up');
 assert.equal(intent('Edu, aumenta o contraste').preferences.contrast,true);
 for(const text of ['Ative o alto contraste.','quero o alto contraste','Adicione o alto contraste.','Adicione alto contraste','aumente o alto contraste','ative o modo de alto contraste','ative o auto contraste','pode ativar o alto contraste?','Edu, ative o alto-contraste'])assert.equal(intent(text).preferences.contrast,true,text);
 assert.equal(intent('quero ativar o modo de alto contraste').preferences.contrast,true);
 for(const amount of [10,20,30,40])assert.equal(intent('quero aumentar a fonte em '+amount).fontAmount,amount);
 assert.equal(intent('ajustar a fonte para 140%').fontOperation,'set');
 assert.equal(intent('como ativar o modo contraste?'),null);
 for(const [text,mode] of [['quero usar o modo voz','voice'],['quero usar o modo leitura','audio'],['quero usar o formulário normal','form'],['usar cadastro guiado','guided'],['quero usar o modo texto','text']])assert.equal(intent(text).mode,mode,text);
 for(const text of ['Explique divisão','Meu texto menciona alto contraste','Não quero ativar alto contraste','Explique como funciona a voz'])assert.equal(intent(text),null,text);
});
test('Nome é dado e enviar é ação no cadastro guiado, inclusive em falas separadas',()=>{
 let submits=0,stored='';const input={name:'name',type:'text',value:'',dispatchEvent(){}};const form={querySelector:()=>input,reportValidity:()=>!!input.value,requestSubmit(){submits++;}};
 const c=vm.createContext({data:null,welcomeStage:'access',guided:true,document:{addEventListener(){},querySelector:()=>form},stash:()=>{stored=input.value;},notify(){},Event:class{}});
 vm.runInContext(fs.readFileSync('public/edu-experience.js','utf8'),c);
 assert.equal(c.eduGuidedValue('Giovanna'),true);assert.equal(stored,'Giovanna');assert.equal(submits,0);
 c.eduGuidedValue('enviar');assert.equal(submits,1);assert.equal(stored,'Giovanna');
 c.eduGuidedValue('Meu nome é Geovana enviar');assert.equal(stored,'Geovana');assert.equal(submits,2);
 input.type='password';form.querySelector=()=>null;c.eduControlMessage=()=>{};c.eduGuidedValue('enviar');assert.equal(submits,2);
});
test('Respostas têm semântica e não executam HTML fornecido pelo modelo',()=>{
 const result=context.formatEduResponse('## Divisão\n\n**Exemplo:**\n\n1. Separe 12 objetos.\n2. Faça 3 grupos.\n\n12 ÷ 3 = 4\n\n<script>alert(1)</script>');
 assert.match(result,/<h3>Divisão<\/h3>/);assert.match(result,/<ol><li>/);assert.match(result,/<strong>Exemplo:/);assert.match(result,/edu-equation/);assert.doesNotMatch(result,/<script>/);assert.match(result,/&lt;script&gt;/);
 assert.doesNotMatch(context.formatEduResponse('**Resultado**\n- Uma parte\n- Outra parte'),/\*\*/);
});
test('Painel usa o formatador na resposta exibida, não apenas uma função isolada',()=>{
 const c=vm.createContext({document:{addEventListener(){}},esc:context.esc,data:{user:{role:'student'},lessons:[]},page:'home',classDraft:null,brand:()=>'',button:()=>'',mascot:()=>'',compactComposer:()=>'',eduMessagesButton:()=>''});
 vm.runInContext(fs.readFileSync('public/edu-experience.js','utf8')+'\n'+fs.readFileSync('public/workspace-v2.js','utf8')+'\nworkspaceMessage="## Divisão\\n\\n1. Forme grupos.\\n2. Conte cada grupo.\\n\\n12 ÷ 3 = 4";',c);
 const html=c.workspaceShell();assert.match(html,/<h3>Divisão<\/h3>/);assert.match(html,/<ol><li>/);assert.match(html,/edu-equation/);assert.doesNotMatch(html,/## Divisão/);
});
test('Compositor de comandos permanece disponível no login e cadastro',()=>{
 const source=fs.readFileSync('public/conversation.js','utf8');assert.match(source,/Peça um apoio ao Edu/);assert.doesNotMatch(source,/access-voice-controls/);
 const compact=fs.readFileSync('public/compact.js','utf8');assert.match(compact,/utility-label.*Ditar/);assert.match(compact,/utility-label.*Ouvir/);
});
