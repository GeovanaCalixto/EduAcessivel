import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync('public/edu-experience.js','utf8');
function setup(valid=true){
 let submits=0,renders=0,checks=0;const error={hidden:true,textContent:''},password={name:'password',type:'password',minLength:10,value:'test-only-password',validity:{valueMissing:!valid},focus(){}};
 const form={querySelector:s=>s==='#form-error'?error:s==='[type=submit]'?{disabled:false}:password,reportValidity(){checks++;return valid;},requestSubmit(){submits++;}};
 const c=vm.createContext({data:null,welcomeStage:'access',authMode:'register',guided:true,document:{addEventListener(){},querySelector:s=>s==='#auth-form'?form:null},notify(){},render(){renders++;}});vm.runInContext(source,c);
 return {c,password,error,form,get submits(){return submits;},get renders(){return renders;},get checks(){return checks;}};
}
test('registration actions use secure form submission without rerendering password',()=>{
 for(const command of ['criar minha conta','Edu, criar minha conta, por favor','avançar','enviar','continuar','confirmar','finalizar cadastro']){
  const s=setup();assert.equal(s.c.eduSubmitAuthCommand(command),true,command);assert.equal(s.submits,1);assert.equal(s.renders,0);assert.equal(s.password.value,'test-only-password');
 }
});
test('validation preserves form and exposes error instead of clearing password',()=>{
 const s=setup(false);s.password.value='';s.c.eduSubmitAuthCommand('enviar');assert.equal(s.submits,0);assert.equal(s.renders,0);assert.equal(s.error.hidden,false);assert.match(s.error.textContent,/senha/);
});
test('short password is rejected locally without reflecting its content',()=>{
 const s=setup();s.password.value='tiny';s.c.eduSubmitAuthCommand('criar minha conta');assert.equal(s.submits,0);assert.match(s.error.textContent,/10 caracteres/);assert.doesNotMatch(s.error.textContent,/tiny/);
});
test('explanations and normal field values are not authentication actions',()=>{
 const s=setup();for(const text of ['Como criar minha conta?','Geovana','A palavra enviar','Não quero avançar'])assert.equal(s.c.eduSubmitAuthCommand(text),false,text);assert.equal(s.submits,0);
});
test('typed command listener consumes authentication action before the generic chat',()=>{
 let listener,submitted=0;const password={type:'password',value:'test-only-password',minLength:10};const form={querySelector:()=>password,reportValidity:()=>true,requestSubmit(){submitted++;}};
 const c=vm.createContext({data:null,welcomeStage:'access',authMode:'register',document:{addEventListener(t,f,capture){if(t==='submit'&&capture)listener=f;},querySelector:()=>form},FormData:class{get(){return 'criar minha conta';}}});vm.runInContext(source,c);
 let prevented=false,stopped=false;listener({target:{getAttribute:()=> 'entry-chat-form'},preventDefault(){prevented=true;},stopImmediatePropagation(){stopped=true;}});assert.equal(submitted,1);assert.equal(prevented,true);assert.equal(stopped,true);
});
