'use strict';
function eduControlIntent(text){
 if(typeof eduPreferenceIntent==='function'){const expanded=eduPreferenceIntent(text);if(expanded)return expanded;}
 let n=String(text).toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/[.!?]+$/,'').replace(/,? por favor$/,'').trim();
 n=n.replace(/^(?:oi[, ]+|edu[, ]+|por favor[, ]+)+/,'').replace(/\s+/g,' ').replace(/^quero que voce /,'');
 if(/^(?:como|o que|por que|porque|explique|qual|quando|nao|não)\b/.test(n))return null;
 n=n.replace(/\balto[- ]contraste\b/g,'alto contraste').replace(/\bauto contraste\b/g,'alto contraste').replace(/^(?:voce pode|pode|poderia) /,'').replace(/^(?:quero )?(?:adicione|adiciona|adicionar|acrescente|acrescentar|habilite|habilitar)\b/,'ativar').replace(/^(?:aumenta|aumente)\b/,'aumentar').replace(/^(?:diminui|diminua)\b/,'diminuir').replace(/^(?:ativa|ative)\b/,'ativar').replace(/^(?:desativa|desative)\b/,'desativar');
 if(/^(?:quero )?(?:aumentar|aumente|ativar|ative|ligar|ligue|melhorar|melhore)(?: o)?(?: modo)?(?: de)? (?:alto contraste|contraste alto)$/.test(n))return {preferences:{contrast:true},message:'Alto contraste ativado.'};
 if(/^(?:(?:quero )?(?:aumentar|aumente|melhorar|melhore) (?:o )?contraste)$/.test(n))return {preferences:{contrast:true},message:'Alto contraste ativado.'};
 if(/^(?:(?:quero )?(?:aumentar|aumente) (?:a |o )?(?:fonte|letra|texto))$/.test(n))return {action:'font-up'};
 if(/^(?:(?:quero )?(?:diminuir|diminua|reduzir|reduza) (?:a |o )?(?:fonte|letra|texto))$/.test(n))return {action:'font-down'};
 const size=/^(?:(?:eu )?quero )?(aumentar|aumente|diminuir|diminua|reduzir|reduza|definir|ajustar|ajuste)(?: o tamanho d[ao])?(?: a| o)? (?:fonte|texto|letra)(?: em| para)? (10|20|30|40|50|60|70|80|90|100|110|120|130|140|150|160|170|180|190|200)(?:\s*%| por cento)?$/.exec(n);
 if(size)return {fontAmount:Number(size[2]),fontOperation:/diminu|reduz/.test(size[1])?'decrease':/defin|ajust/.test(size[1])||/ para /.test(n)?'set':'increase'};
 const off=/^(?:(?:eu )?quero )?(?:desativar|desative|desligar|desligue|parar|pare|remover|remova|tirar|tire)\b/.test(n);
 n=n.replace(/^(?:eu )?(?:quero|gostaria de|preciso de) /,'').replace(/^(?:ativar|ative|usar|use|ligar|ligue|colocar|coloque|mudar para|mude para|desativar|desative|desligar|desligue|parar|pare|remover|remova|tirar|tire) /,'').replace(/^(?:o |a )?/,'').replace(/^modo (?:de )?/,'');
 if(/^(?:alto contraste|contraste alto|contraste)$/.test(n))return {preferences:{contrast:!off},message:off?'Alto contraste desativado.':'Alto contraste ativado. Você também pode ajustar em Acessibilidade.'};
 if(/^(?:voz|ditado|microfone)$/.test(n))return {mode:off?'voice-off':'voice'};
 if(/^(?:leitura|leitura em voz alta|audio|ouvir|ouvir o edu)$/.test(n))return {mode:off?'audio-off':'audio'};
 if(/^(?:texto|teclado|digitacao)$/.test(n))return {mode:'text'};
 if(/^(?:formulario|formulario normal|formulario convencional|formulario tradicional)$/.test(n))return {mode:'form'};
 if(/^(?:cadastro guiado|login guiado|acesso guiado|uma etapa por vez|conversa guiada)$/.test(n))return {mode:'guided'};
 if(/^(?:texto simples|linguagem simples|leitura simplificada)$/.test(n))return {preferences:{simple:!off},message:off?'Apresentação simplificada desativada.':'Apresentação simplificada ativada.'};
 if(/^(?:movimento reduzido|movimentos reduzidos|menos animacoes)$/.test(n))return {preferences:{reduced:!off},message:off?'Preferência de movimento reduzido desativada.':'Movimento reduzido ativado.'};
 const old=assistantControlIntent(text);return old&&old.action!=='logout'&&!old.studyProfile?old:null;
}
function eduInline(text){return esc(text).replace(/&lt;br\s*\/?&gt;/gi,'<br>').replace(/`([^`]+)`/g,'<code>$1</code>').replace(/\*\*([^*]+)\*\*/g,'<strong>$1</strong>').replace(/__([^_]+)__/g,'<strong>$1</strong>').replace(/\*([^*\n]+)\*/g,'<em>$1</em>');}
function formatEduResponse(text){
 const lines=String(text).replace(/\r/g,'').replace(/\s+(?=\d+[.)]\s)/g,'\n').replace(/(<br\s*\/?>)/gi,'\n').split('\n');let html='',list='',paragraph=[],code=null;
 const flush=()=>{if(paragraph.length){const t=paragraph.join(' ');html+=`<p${/^[\d\s()+−+*/÷×.,=-]+$/.test(t)&&/[=÷×]/.test(t)?' class="edu-equation"':''}>${eduInline(t)}</p>`;paragraph=[];}if(list){html+=`</${list}>`;list='';}};
 for(let i=0;i<lines.length;i++){const line=lines[i],t=line.trim();if(t.startsWith('```')){flush();if(code===null)code=[];else{html+='<pre><code>'+esc(code.join('\n'))+'</code></pre>';code=null;}continue;}if(code!==null){code.push(line);continue;}
 if(t.includes('|')&&i+1<lines.length&&/^\s*\|?\s*:?-{3,}/.test(lines[i+1])){flush();const cells=row=>row.trim().replace(/^\|/,'').replace(/\|$/,'').split('|').map(c=>c.trim());const headers=cells(t);html+='<div class="edu-table-scroll"><table><thead><tr>'+headers.map(c=>'<th scope="col">'+eduInline(c)+'</th>').join('')+'</tr></thead><tbody>';i++;while(i+1<lines.length&&lines[i+1].includes('|')&&lines[i+1].trim()){const values=cells(lines[++i]);html+='<tr>'+headers.map((_,j)=>'<td>'+eduInline(values[j]||'')+'</td>').join('')+'</tr>';}html+='</tbody></table></div>';continue;}
 if(!t||/^[-*_]{3,}$/.test(t)){flush();continue;}
 const heading=/^#{1,6}\s+(.+)$/.exec(t);if(heading){flush();html+='<h3>'+eduInline(heading[1])+'</h3>';continue;}
 const item=/^(?:([-*+])\s+|\d+[.)]\s+)(.+)$/.exec(t);if(item){const tag=item[1]?'ul':'ol';if(paragraph.length||list&&list!==tag)flush();if(!list){html+=`<${tag}>`;list=tag;}html+='<li>'+eduInline(item[2])+'</li>';continue;}
 if(list)flush();if(/^\*\*[^*]+\*\*:?$/.test(t)){flush();html+='<h3>'+eduInline(t)+'</h3>';continue;}paragraph.push(t);
 }flush();if(code!==null)html+='<pre><code>'+esc(code.join('\n'))+'</code></pre>';return html;
}
function eduControlMessage(message){if(data){workspaceMessage=message;workspaceSources=[];workspaceValidation='';}else entryMessage=message;render();const live=document.querySelector('#announcer');if(live)live.textContent=message;}
async function runEduControl(control){
 if(!data)stash();
 if(control.mode){
  const mode=control.mode;
  if(mode==='form'||mode==='guided'){if(data){eduControlMessage('O formulário de acesso fica na entrada. Você já está na sua conta; seus recursos estão em Menu e Acessibilidade.');return;}welcomeStage='access';guided=mode==='guided';step=0;eduControlMessage(guided?'Vamos seguir uma etapa por vez.':'Formulário convencional ativado. Mantive seu nome, e-mail e perfil já preenchidos.');document.querySelector('#auth-form input')?.focus();return;}
  if(mode==='voice'){eduControlMessage('Vou iniciar o modo voz. Autorize o microfone se o navegador solicitar. Depois revise a transcrição e envie. Você também pode usar o ícone de microfone, “Ditar”.');startDirectDictation(data?'workspace-chat':'entry-chat',document.querySelector('[data-action="quick-dictate"]'));return;}
  if(mode==='voice-off'){endDictation();eduControlMessage('Microfone encerrado. Você pode continuar por texto.');return;}
  if(mode==='audio'){if(!('speechSynthesis'in window)){eduControlMessage('Este navegador não oferece leitura em áudio. O texto continua disponível para seu leitor de tela.');return;}entryModes.audio=true;const current=data?workspaceMessage:entryMessage;eduControlMessage('Leitura em voz alta ativada. Use o ícone de alto-falante, “Ouvir”, para ouvir ou parar a resposta.');speak(current||(!data?entryInstruction():'Leitura em voz alta ativada.'));return;}
  endDictation();stopNaturalVoice();entryModes.audio=false;eduControlMessage(mode==='text'?'Vamos seguir por texto. O teclado e seu leitor de tela continuam disponíveis.':'Leitura em voz alta encerrada.');return;
 }
 const next={...prefs,...control.preferences};if(control.fontAmount){const base=Number(prefs.scale)||1,amount=control.fontAmount/100;next.scale=Math.round(Math.max(1,Math.min(2,control.fontOperation==='set'?amount:base+(control.fontOperation==='decrease'?-amount:amount)))*100)/100;control.message=`Tamanho do texto ajustado para ${Math.round(next.scale*100)}% do padrão. O aumento pedido é aplicado em pontos percentuais, entre 100% e 200%.`;}
 if(control.action?.startsWith('font-'))next.scale=Math.round(Math.max(1,Math.min(2,(Number(prefs.scale)||1)+(control.action==='font-up'?.1:-.1)))*100)/100;
 if(data)accept(await api('preferences',{preferences:next}));else{prefs=next;applyPrefs();}
 eduControlMessage(control.message||'Pronto. Atualizei seu apoio. Você também pode ajustar em Acessibilidade.');
}
function eduLetterMark(letter,modifier){
 if(!/^[\p{L}]$/u.test(letter))return null;
 const n=String(modifier).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
 if(/^maiuscul[ao]$/.test(n))return letter.toUpperCase();
 if(/^minuscul[ao]$/.test(n))return letter.toLowerCase();
 const key=letter.normalize('NFD')[0].toLowerCase(),marks={agudo:{a:'á',e:'é',i:'í',o:'ó',u:'ú'},circunflexo:{a:'â',e:'ê',i:'î',o:'ô',u:'û'},grave:{a:'à',e:'è',i:'ì',o:'ò',u:'ù'},crase:{a:'à'},til:{a:'ã',o:'õ',n:'ñ'},cedilha:{c:'ç'}};
 const value=marks[n]?.[key];return value?(letter===letter.toUpperCase()?value.toUpperCase():value):null;
}
function eduSpelledText(text){
 const raw=String(text),key=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
 if(/^(?:edu[, ]+)?(?:explique|como|o que|qual|por que)\b/i.test(raw.trim()))return raw;
 const names={be:'b',ce:'c',de:'d',efe:'f',ge:'g',aga:'h',jota:'j',ka:'k',ele:'l',eme:'m',ene:'n',pe:'p',que:'q',erre:'r',esse:'s',te:'t',ve:'v',dabliu:'w',xis:'x',ipsilon:'y',ze:'z'};
 const words=raw.match(/[\p{L}\p{N}]+|[^\p{L}\p{N}]+/gu)||[];let out='';
 const letter=t=>/^[a-záàâãéêíóôõúüç]$/i.test(t)?t.toLowerCase():names[key(t)];
 for(let i=0;i<words.length;){
  if(key(words[i])==='espaco'){out+=' ';i++;continue;}
  if(!letter(words[i])){out+=words[i++];continue;}
  let j=i,value='',explicit=false,count=0;
  while(j<words.length&&letter(words[j])){
   let part=letter(words[j]);j++;count++;
   while(/^[\s,]+$/.test(words[j]||'')){
    let next=j+1;while(/^(?:com|acento|o)$/.test(key(words[next]||''))&&/^[\s,]+$/.test(words[next+1]||''))next+=2;
    const marked=eduLetterMark(part,words[next]||'');if(!marked)break;part=marked;j=next+1;explicit=true;
   }
   value+=part;
   if(/^\s+$/.test(words[j]||'')&&letter(words[j+1]||'')){j++;continue;}break;
  }
  out+=explicit||count>=3?value:words.slice(i,j).join('');i=j;
 }
 return out===raw?raw:out.replace(/\.(?=\s|$)/g,' ').replace(/\s+/g,' ').trim();
}
function eduFieldEditIntent(text){
 const raw=String(text).trim().replace(/^(?:edu[, ]+|por favor[, ]+)+/i,'').replace(/^(?:(?:eu )?quero|pode|poderia)\s+/i,'').replace(/[, ]*por favor[.!?]*$/i,'').replace(/[.!?]+$/,'').replace(/^(apagar|apague|limpar|limpe) tudo$/i,'$1');
 const m=/^(corrigir|corrija|apagar|apague|limpar|limpe|substituir|substitua)(?:\s+(?:(?:o|a|meu|minha)\s+)?(campo|e-?mail|nome|senha|texto|resposta|título|titulo))?(?:\s+(?:por|para)\s+([\s\S]+))?$/i.exec(raw);
 return m?{clear:!m[3],value:m[3]||'',field:(m[2]||'').toLowerCase()}:null;
}
function eduApplyFieldEdit(text,input){
 const edit=eduFieldEditIntent(text);if(!edit||!input||input.disabled||input.readOnly)return false;
 if(edit.field==='senha'&&input.type!=='password')return false;
 if(/e-?mail/.test(edit.field)&&input.type!=='email'&&input.name!=='email')return false;
 if(input.type==='password'&&!edit.clear){notify('Preencha a senha diretamente no campo seguro.');return true;}
 const value=edit.clear?'':input.type==='time'?eduSpokenTime(edit.value,true):input.type==='email'||input.name==='email'?eduEmailDictation(edit.value):eduTextDictation(edit.value,'',false,input);
 if(!edit.clear&&input.type==='time'&&!value){notify('Horário inválido. Diga, por exemplo, meio-dia e cinquenta.');return true;}
 input.value=value;
 input.dispatchEvent(new Event('input',{bubbles:true}));
 if(typeof data!=='undefined'&&!data&&typeof stash==='function')stash();
 notify(edit.clear?'Campo limpo. Informe o valor correto e depois envie.':'Campo corrigido. Revise antes de enviar.');return true;
}
let eduLastEditField=null;
function eduHandleFieldEdit(text,target){
 const edit=eduFieldEditIntent(text),mark=/^(?:com\s+)?(?:acento\s+)?(agudo|circunflexo|grave|crase|til|cedilha|maiúscul[ao]|minúscul[ao]|maiuscul[ao]|minuscul[ao])[.!?]*$/i.exec(String(text).trim());if(!edit&&!mark)return false;
 const root=document.querySelector('dialog[open] form')||document.querySelector('#auth-form');
 let field=document.getElementById(target);
 if(root&&(target==='entry-chat'||target==='workspace-chat')){
  const selector=edit?.field==='senha'?'input[type=password]':/e-?mail/.test(edit?.field||'')?'input[type=email],input[name=email]':edit?.field==='nome'?'input[name=name],input[name=title]':null;
  field=selector?root.querySelector(selector):eduLastEditField?.isConnected&&root.contains?.(eduLastEditField)?eduLastEditField:root.querySelector('input:not([type=hidden]):not([type=password]),textarea')||root.querySelector('input[type=password]');
 }
 if(edit)return eduApplyFieldEdit(text,field);
 if(!field||field.type==='password'||field.disabled||field.readOnly)return false;
 const value=String(field.value||''),last=value.slice(-1),letter=eduLetterMark(last,mark[1]);
 if(!letter)return false;
 field.value=value.slice(0,-1)+letter;field.dispatchEvent(new Event('input',{bubbles:true}));
 if(typeof data!=='undefined'&&!data&&typeof stash==='function')stash();notify('Última letra ajustada. Revise antes de enviar.');return true;
}
document.addEventListener('focusin',event=>{
 const field=event.target;if(!field?.matches?.('input[type=text],input[type=email],input[type=password],input:not([type]),textarea')||['entry-chat','workspace-chat'].includes(field.id)||field.readOnly||field.disabled)return;
 eduLastEditField=field;
 const form=field.closest('form');if(!form)return;
 let tools=form.querySelector('[data-field-edit-tools]');if(!tools){tools=document.createElement('div');tools.dataset.fieldEditTools='';tools.className='row';for(const label of ['Corrigir','Apagar']){const b=document.createElement('button');b.type='button';b.className='btn small ghost';b.textContent=label;b.addEventListener('click',()=>{const current=eduLastEditField;if(!current?.isConnected||!form.contains(current))return;eduApplyFieldEdit('apagar',current);current.focus();});tools.append(b);}form.append(tools);}
 tools.setAttribute('aria-label','Correção do campo selecionado');
});
function eduSpokenTime(text,bare=false){
 let n=String(text).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/[.!?,]+$/,'');
 if(/^(?:edu[, ]+)?(?:como|explique|o que|por que)\b/.test(n))return '';
 n=n.replace(/\bmeio[ -]?dia\b/g,'12 horas').replace(/\bmeia[ -]?noite\b/g,'0 horas');
 const units={zero:0,um:1,uma:1,dois:2,duas:2,tres:3,quatro:4,cinco:5,seis:6,sete:7,oito:8,nove:9,dez:10,onze:11,doze:12,treze:13,catorze:14,quatorze:14,quinze:15,dezesseis:16,dezasseis:16,dezessete:17,dezassete:17,dezoito:18,dezenove:19,dezanove:19};
 const tens={vinte:20,trinta:30,quarenta:40,cinquenta:50,sessenta:60};
 const unit='(?:zero|um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove)';
 const number='(?:\\d{1,3}|(?:vinte|trinta|quarenta|cinquenta|sessenta)(?:\\s+e\\s+'+unit+')?|'+Object.keys(units).sort((a,b)=>b.length-a.length).join('|')+')';
 const minute='(?:um quarto|meia|'+number+')';
 const read=value=>{value=value.trim();if(/^\d+$/.test(value))return Number(value);if(value==='meia')return 30;if(value==='um quarto')return 15;if(Object.hasOwn(units,value))return units[value];const parts=value.split(/\s+e\s+/);return Object.hasOwn(tens,parts[0])?tens[parts[0]]+(parts.length===1?0:units[parts[1]]??NaN):NaN;};
 const end='(?![\\p{L}\\p{N}:])';
 let match=new RegExp('(?<![\\p{L}\\p{N}:])('+number+')\\s*(?::|dois\\s+pontos)\\s*('+number+')'+end,'u').exec(n);
 if(!match)match=new RegExp('\\b('+number+')\\s*(?:h|horas?)(?:\\s*(?:e\\s+)?('+minute+')(?:\\s+minutos?)?)?'+end,'u').exec(n);
 if(!match)match=new RegExp('\\b('+number+')\\s+e\\s+('+minute+')(?:\\s+minutos?)?'+end,'u').exec(n);
 if(!match)match=new RegExp('\\b(?:as|para|pra|horario(?: de)?)\\s+('+number+')(?:\\s+horas?)?'+end,'u').exec(n);
 if(!match&&bare)match=new RegExp('^('+number+')(?:\\s+(?:da|de)\\s+(?:manha|tarde|noite|madrugada))?$','u').exec(n);
 if(!match)return '';
 let hour=read(match[1]),mins=match[2]?read(match[2]):0;
 if(hour<0||hour>23||mins<0||mins>59||!Number.isFinite(hour)||!Number.isFinite(mins))return '';
 const period=/\b(?:da|de)\s+(tarde|noite|manha|madrugada)\b/.exec(n.slice(match.index));
 if(period&&hour<=12){if(/tarde|noite/.test(period[1])&&hour<12)hour+=12;else if(/manha|madrugada|noite/.test(period[1])&&hour===12)hour=0;}
 return String(hour).padStart(2,'0')+':'+String(mins).padStart(2,'0');
}

function eduTextDictation(text,previous='',spoken=false,input=null){
 const timeField=input?.type==='time'||input?.name==='time'||input?.id==='workspace-chat'&&typeof eduTaskDraft!=='undefined'&&eduTaskDraft?.kind==='schedule'&&typeof eduTaskStage==='function'&&eduTaskStage()==='time';
 if(timeField){const time=eduSpokenTime(text,true);if(time)return time;}
 const value=eduSpelledText(text);
 const fragment=/^(?:[a-záàâãéêíóôõúç]|b[eé]|c[eê]|d[eê]|efe|g[eê]|ag[aá]|jota|k[aá]|ele|eme|ene|p[eê]|qu[eê]|erre|esse|t[eê]|v[eê]|d[aá]bliu|xis|[ií]psilon|z[eê])(?:\s+(?:com\s+)?(?:acento\s+)?(?:mai[uú]scul[ao]|min[uú]scul[ao]|agudo|circunflexo|grave|crase|til|cedilha))*[.!?]*$/i.test(String(text).trim());
 return spoken&&fragment?previous+value:value;
}
function eduEmailDictation(text,previous='',spoken=false){
 const raw=String(text).trim();if(/^[^\s@]+@[^\s@]+$/.test(raw))return raw;
 const key=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
 const letters={a:'a',be:'b',ce:'c',de:'d',e:'e',efe:'f',ge:'g',g:'g',aga:'h',i:'i',jota:'j',ka:'k',ele:'l',eme:'m',ene:'n',o:'o',pe:'p',que:'q',erre:'r',esse:'s',te:'t',u:'u',ve:'v',dabliu:'w',xis:'x',ipsilon:'y',ze:'z'};
 const symbols={arroba:'@',ponto:'.',underline:'_',hifen:'-',traco:'-',mais:'+',zero:'0',um:'1',dois:'2',tres:'3',quatro:'4',cinco:'5',seis:'6',sete:'7',oito:'8',nove:'9'};
 const explicit=/^(?:meu e-?mail [ée]|o e-?mail [ée]|substituir por|substitua por)\s+/i.test(raw);
 const tokens=raw.replace(/^(?:meu e-?mail [ée]|o e-?mail [ée]|substituir por|substitua por)\s+/i,'').replace(/[,!?]/g,' ').replace(/\.(?=\s|$)/g,' ').replace(/\b(?:tra[çc]o baixo|sub[ -]?linhado)\b/gi,'underline').replace(/\bletra\s+/gi,'').replace(/\bde forma\b/gi,'').trim().split(/\s+/);
 let value='',spelled=true;
 for(let i=0;i<tokens.length;i++){
  const token=tokens[i],n=key(token);let part=letters[n]||( /^[a-z]$/i.test(token)?token:symbols[n]);
  if(part===undefined){part=token;spelled=false;}
  const modifier=key(tokens[i+1]||'');if(/^(?:maiuscul[ao]|minuscul[ao])$/.test(modifier)&&/^[a-z]$/i.test(part)){part=modifier.startsWith('maiuscul')?part.toUpperCase():part.toLowerCase();i++;}
  value+=part;
 }
 const fullAddress=value.includes('@')&&value!=='@';
 const append=spoken&&!explicit&&previous&&!fullAddress&&(spelled||!value.includes('@')&&previous.includes('@'));
 return (append?previous:'')+value;
}
function eduAuthAction(text){
 const n=String(text).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/^(?:edu[, ]+|por favor[, ]+)+/,'').replace(/[, ]*por favor[.!?]*$/,'').replace(/[.!?]+$/,'').replace(/^(?:(?:eu )?quero|pode|poderia) /,'');
 if(/^(?:enviar|envie|pode enviar|avancar|avance|continuar|continue|prosseguir|prossiga|confirmar|confirme|concluir|conclua|finalizar|finalize)$/.test(n))return 'submit';
 if(/^(?:criar|crie|cadastrar|cadastre)(?: a| uma| minha| a minha)? conta$/.test(n)||/^(?:finalizar|concluir|confirmar)(?: o| meu| o meu)? cadastro$/.test(n))return 'register';
 if(/^(?:entrar|entre|acessar|acesse)(?: na| a)?(?: minha)? conta$/.test(n)||/^(?:entrar|fazer login)$/.test(n))return 'login';
 return null;
}
function eduAuthValidation(form,field=null){
 field=field||form.querySelector(':invalid');if(!field)return;
 const names={password:'a senha no campo seguro',email:'seu e-mail',name:'seu nome',role:'seu perfil'};
 let message=field.validationMessage||'Revise '+(names[field.name]||'o campo indicado')+' antes de continuar.';
 if(field.validity?.valueMissing)message='Preencha '+(names[field.name]||'o campo indicado')+' antes de continuar.';
 if(field.name==='password'&&field.minLength>0&&field.value.length<field.minLength)message='A senha precisa ter pelo menos '+field.minLength+' caracteres. Preencha-a no campo seguro.';
 const error=form.querySelector('#form-error');if(error){error.textContent=message;error.hidden=false;}
 const live=document.querySelector('#announcer');if(live)live.textContent=message;field.focus?.();
}
function eduSubmitAuthCommand(text){
 if(data)return false;const action=eduAuthAction(text);if(!action||typeof welcomeStage==='undefined'||welcomeStage!=='access')return false;
 const form=document.querySelector('#auth-form');if(!form)return false;
 if(action!=='submit'&&typeof authMode!=='undefined'&&action!==authMode){if(typeof startEntry==='function'){startEntry(action);return true;}return false;}
 if(form.querySelector('[type=submit]')?.disabled)return true;
 if(!form.querySelector('input,select')){notify('Preencha os campos de acesso antes de continuar.');return true;}
 const password=form.querySelector('input[type=password]');
 if(password&&password.minLength>0&&password.value.length<password.minLength){eduAuthValidation(form,password);return true;}
 if(!form.reportValidity()){eduAuthValidation(form);return true;}
 form.requestSubmit();return true;
}
document.addEventListener('invalid',event=>{const form=event.target.form;if(form?.getAttribute('id')==='auth-form')eduAuthValidation(form,event.target);},true);
function eduGuidedValue(text,spoken=false){if(data||welcomeStage!=='access'||!guided)return false;const form=document.querySelector('#auth-form');if(!form)return false;if(eduSubmitAuthCommand(text))return true;const candidate=form.querySelector('input:not([type=password]),select')||form.querySelector('input[type=password]');if(eduApplyFieldEdit(text,candidate))return true;const send=/^(?:enviar|envie|continuar|continue|confirmar|confirme|pode enviar)[.!?]*$/i.test(text.trim()),suffix=/[,\s]+(?:e )?(?:enviar|envie|continuar|continue|confirmar|confirme)[.!?]*$/i;let value=text.trim().replace(suffix,'').trim();const submit=send||suffix.test(text.trim());const input=form.querySelector('input:not([type=password]),select');if(!input){notify('A senha fica no campo seguro. Preencha-a e diga enviar ou use o botão para concluir. Ela não é recebida por voz.');return true;}
 if(!send){if(input.name==='name')value=value.replace(/^(?:meu nome [ée]|me chamo|pode me chamar de)\s+/i,'');if(input.name==='name')value=eduTextDictation(value,input.value,spoken);if(input.name==='email')value=eduEmailDictation(value,input.value,spoken);if(input.name==='role'){if(/professor/i.test(value))value='teacher';else if(/alun|estudante/i.test(value))value='student';else{notify('Diga estudante ou professor e depois enviar.');return true;}}input.value=value;input.dispatchEvent(new Event('input',{bubbles:true}));stash();}
 if(submit){if(form.reportValidity()){form.requestSubmit();const next=document.querySelector('#auth-form');if(next?.querySelector('input[type=password]')&&!next.querySelector('input:not([type=password]),select')){endDictation();notify('Preencha a senha no campo seguro. O microfone foi encerrado.');}}}else notify(input.name==='name'?`Nome preenchido: ${value}. Diga ou escreva enviar para continuar.`:'Resposta preenchida. Revise e diga ou escreva enviar.');return true;
}
function eduNavigationIntent(text){
 let n=String(text).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/^(?:edu[, ]+|por favor[, ]+)+/,'').replace(/[, ]*por favor[.!?]*$/,'').replace(/[.!?]+$/,'').replace(/\s+/g,' ');
 n=n.replace(/^(?:eu quero|quero|pode|poderia) /,'');
 if(/^(?:voltar|volte|retornar|retorne|ir|va)(?: a| para| pra)?(?: a| o)? (?:conversa(?: principal| inicial| com (?:o )?edu)?|tela inicial|inicio)$/.test(n)||/^(?:fechar|feche|sair d[ao]) (?:a |o )?(?:menu de )?acessibilidade$/.test(n))return 'conversation';
 return null;
}
function runEduNavigation(){
 if(!data)stash();closeModal();
 if(data){page='home';workspaceMessage=typeof classDraft!=='undefined'&&classDraft?classPrompt():'O que você quer fazer agora?';workspaceSources=[];workspaceValidation='';}
 else{welcomeStage='welcome';entryMessage='Você voltou à conversa com o Edu. Podemos continuar quando quiser.';}
 render();document.querySelector(data?'#workspace-chat':'#entry-chat')?.focus();
 const live=document.querySelector('#announcer');if(live)live.textContent='Você voltou à conversa com o Edu.';
}
function receiveEduSpeech(text,target){
 if(target==='entry-chat'&&eduSubmitAuthCommand(text))return true;
 if(eduHandleFieldEdit(text,target))return true;
 if(target==='help-body'&&typeof receiveEduHelpSpeech==='function')return receiveEduHelpSpeech(text);
 if(target==='help-response-body'&&typeof receiveEduTeacherReplySpeech==='function')return receiveEduTeacherReplySpeech(text);
 if(target==='workspace-chat'&&typeof handleEduLiveAccess==='function'&&handleEduLiveAccess(text,{speech:true}))return true;
 const control=eduControlIntent(text);if(control){runEduControl(control).catch(e=>notify(e.message));return true;}
 if(eduNavigationIntent(text)){runEduNavigation();return true;}
 if(target==='entry-chat'&&eduGuidedValue(text,true))return true;
 if(target==='workspace-chat'&&typeof handleEduWorkspaceMessage==='function'&&handleEduWorkspaceMessage(text,true))return true;
 const input=document.getElementById(target);
 if(target==='workspace-chat'&&typeof classDraft!=='undefined'&&classDraft&&typeof classConversationAction==='function'){
  const ready=!!(classDraft.title&&classDraft.subject),action=classConversationAction(text,ready);
  if(action){
   const send=/^(?:enviar|envie)[.!?]*$/i.test(text.trim());
   if(action==='confirm'&&input?.value.trim()&&(!ready||send))input.form?.requestSubmit();else handleClassMessage(text);
   return true;
  }
 }
 if(!input||input.type==='password')return false;
 const send=/^(?:enviar|envie|pode enviar)[.!?]*$/i.test(text.trim()),suffix=/[,\s]+(?:e )?(?:enviar|envie)[.!?]*$/i;
 if(send){if(input.value.trim())input.form?.requestSubmit();return true;}
 if(suffix.test(text)){const content=text.replace(suffix,'').trim();input.value=input.type==='email'?eduEmailDictation(content):eduTextDictation(content,'',true,input);input.dispatchEvent(new Event('input',{bubbles:true}));input.form?.requestSubmit();return true;}
 return false;
}
function eduAccessibilityHelp(text){const n=text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');if(!/^(?:edu[, ]+)?(?:como|o que|para que|qual)\b/.test(n))return null;if(/contraste/.test(n))return 'O alto contraste aumenta a diferença entre o texto e o fundo. Para ativar aqui, escreva ou diga: “Edu, ativa o contraste”. Também está disponível em Acessibilidade. Como você fez uma pergunta, não alterei sua preferência.';if(/fonte|letra|tamanho do texto/.test(n))return 'Para ajustar o texto aqui, diga ou escreva “Edu, aumenta a letra” ou “aumentar a fonte em 20%”. Você também pode escolher o tamanho em Acessibilidade. Esta explicação não muda sua preferência.';return null;}
document.addEventListener('submit',event=>{if(!['entry-chat-form','workspace-chat-form'].includes(event.target.getAttribute('id')))return;const text=String(new FormData(event.target).get('message')||'');if(event.target.getAttribute('id')==='entry-chat-form'&&eduSubmitAuthCommand(text)){event.preventDefault();event.stopImmediatePropagation();return;}if(eduHandleFieldEdit(text,event.target.getAttribute('id')==='entry-chat-form'?'entry-chat':'workspace-chat')){event.preventDefault();event.stopImmediatePropagation();return;}if(data&&typeof handleEduLiveAccess==='function'&&handleEduLiveAccess(text)){event.preventDefault();event.stopImmediatePropagation();return;}const control=eduControlIntent(text),help=eduAccessibilityHelp(text),navigation=eduNavigationIntent(text);if(control||help||navigation||typeof handleEduWorkspaceMessage==='function'&&data&&handleEduWorkspaceMessage(text)||event.target.getAttribute('id')==='entry-chat-form'&&eduGuidedValue(text)){event.preventDefault();event.stopImmediatePropagation();if(navigation)runEduNavigation();else if(help)eduControlMessage(help);else if(control)runEduControl(control).catch(error=>notify(error.message));}},true);

