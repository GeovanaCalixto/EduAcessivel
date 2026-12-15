import {test} from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import fs from 'node:fs';
const context=vm.createContext({document:{addEventListener(){}},esc:s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))});
vm.runInContext(fs.readFileSync('public/assistant-controls.js','utf8')+'\n'+fs.readFileSync('public/edu-experience.js','utf8'),context);
const intent=s=>context.eduControlIntent(s);
test('Comandos explícitos em português funcionam antes e depois do login',()=>{
 for(const text of ['quero ativar o modo alto contraste','Ative alto contraste','Quero usar modo contraste, por favor'])assert.equal(intent(text).preferences.contrast,true,text);
 assert.equal(intent('quero desativar o modo alto contraste').preferences.contrast,false);
 for(const [text,mode] of [['quero usar o modo voz','voice'],['quero usar o modo leitura','audio'],['quero usar o formulário normal','form'],['usar cadastro guiado','guided'],['quero usar o modo texto','text']])assert.equal(intent(text).mode,mode,text);
 for(const text of ['Explique divisão','Meu texto menciona alto contraste','Não quero ativar alto contraste','Explique como funciona a voz'])assert.equal(intent(text),null,text);
});
test('Respostas têm semântica e não executam HTML fornecido pelo modelo',()=>{
 const result=context.formatEduResponse('## Divisão\n\n**Exemplo:**\n\n1. Separe 12 objetos.\n2. Faça 3 grupos.\n\n12 ÷ 3 = 4\n\n<script>alert(1)</script>');
 assert.match(result,/<h3>Divisão<\/h3>/);assert.match(result,/<ol><li>/);assert.match(result,/<strong>Exemplo:/);assert.match(result,/edu-equation/);assert.doesNotMatch(result,/<script>/);assert.match(result,/&lt;script&gt;/);
 assert.doesNotMatch(context.formatEduResponse('**Resultado**\n- Uma parte\n- Outra parte'),/\*\*/);
});
test('Compositor de comandos permanece disponível no login e cadastro',()=>{
 const source=fs.readFileSync('public/conversation.js','utf8');assert.match(source,/Peça um apoio ao Edu/);assert.doesNotMatch(source,/access-voice-controls/);
 const compact=fs.readFileSync('public/compact.js','utf8');assert.match(compact,/utility-label.*Ditar/);assert.match(compact,/utility-label.*Ouvir/);
});
