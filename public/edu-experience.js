'use strict';
function eduControlIntent(text){
 let n=String(text).toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/[.!?]+$/,'').replace(/,? por favor$/,'').trim();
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
 const lines=String(text).replace(/\r/g,'').split('\n');let html='',list='',paragraph=[],code=null;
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
 const next={...prefs,...control.preferences};if(control.action?.startsWith('font-')){const sizes=[1,1.15,1.3,1.5],i=Math.max(0,sizes.indexOf(Number(prefs.scale)));next.scale=sizes[Math.max(0,Math.min(3,i+(control.action==='font-up'?1:-1)))];}
 if(data)accept(await api('preferences',{preferences:next}));else{prefs=next;applyPrefs();}
 eduControlMessage(control.message||'Pronto. Atualizei seu apoio. Você também pode ajustar em Acessibilidade.');
}
document.addEventListener('submit',event=>{if(!['entry-chat-form','workspace-chat-form'].includes(event.target.id))return;const text=String(new FormData(event.target).get('message')||'');const control=eduControlIntent(text);if(!control)return;event.preventDefault();event.stopImmediatePropagation();runEduControl(control).catch(error=>notify(error.message));},true);
