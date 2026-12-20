'use strict';
let activeDictation=null;
function announceDictation(text){const live=document.querySelector('#announcer');if(live)live.textContent=text;let status=document.querySelector('#dictation-inline');const field=activeDictation?document.getElementById?.(activeDictation.target):null,form=field?.closest?.('form')||document.querySelector('dialog[open] form');if(!status){status=document.createElement('p');status.id='dictation-inline';status.className='dictation-inline';}const rootForm=form&&['workspace-chat-form','entry-chat-form'].includes(form.id);if(form&&!rootForm&&form.append)form.append(status);else{const composer=rootForm?form:document.querySelector('.conversation-composer');if(composer?.parentNode)composer.parentNode.insertBefore(status,composer.nextSibling);}status.hidden=false;status.textContent=text;clearTimeout(announceDictation.timer);if(!/^Ouvindo/.test(text))announceDictation.timer=setTimeout(()=>{status.hidden=true;status.textContent='';},3500);}
function endDictation(){const active=activeDictation;activeDictation=null;if(active){active.recognition.stop();if(active.button?.isConnected){active.button.setAttribute('aria-pressed','false');active.button.classList.remove('recording');}}document.querySelectorAll('.onboard-character').forEach(el=>el.classList.remove('is-listening'));}
function startDirectDictation(target,trigger=null){
 const field=document.getElementById(target);
 if(!field||field.type==='password'){notify('Use um campo de texto ou e-mail. Senhas permanecem no campo seguro.');return;}
 stopNaturalVoice();
 if(activeDictation){endDictation();announceDictation('Ditado encerrado. Revise o texto antes de enviar.');return;}
 const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!Recognition){notify('O navegador não oferece ditado. Você pode digitar ou usar seu recurso assistivo.');return;}
 const recognition=new Recognition();recognition.lang='pt-BR';recognition.interimResults=false;recognition.continuous=true;
 const active={recognition,button:trigger,target,processedResults:new Set()};activeDictation=active;
 recognition.onstart=()=>{trigger?.setAttribute('aria-pressed','true');trigger?.classList.add('recording');document.querySelectorAll('.onboard-character').forEach(el=>el.classList.add('is-listening'));if(typeof setEduMood==='function')setEduMood('listening');announceDictation('Ouvindo. Diga corrigir ou apagar para limpar o campo. Clique novamente ou pressione Escape para parar.');};
 recognition.onresult=e=>{if(activeDictation!==active)return;for(let i=e.resultIndex;i<e.results.length;i++){const result=e.results[i];if(!result.isFinal||active.processedResults.has(i))continue;active.processedResults.add(i);let text=result[0].transcript;const current=document.getElementById(active.target);if(!current||current.type==='password')return;if(typeof receiveEduSpeech==='function'&&receiveEduSpeech(text,active.target)){if(activeDictation!==active)return;continue;}if(current.type==='time'&&typeof eduSpokenTime==='function'&&!eduSpokenTime(text,true)){announceDictation('Horário inválido. Diga, por exemplo, meio-dia e cinquenta.');continue;}if(current.type==='email')text=eduEmailDictation(text,current.value,true);else if(typeof eduTextDictation==='function')text=eduTextDictation(text,current.value,true,current);current.value=text;current.dispatchEvent(new Event('input',{bubbles:true}));announceDictation('Ditado preenchido. Revise antes de enviar.');current.focus();}};
 recognition.onerror=e=>{announceDictation(e.error==='not-allowed'?'Microfone não autorizado. Você pode continuar por texto.':'Não foi possível reconhecer. Tente novamente ou digite.');};
 recognition.onend=()=>{if(activeDictation===active)activeDictation=null;trigger?.setAttribute('aria-pressed','false');trigger?.classList.remove('recording');document.querySelectorAll('.onboard-character').forEach(el=>el.classList.remove('is-listening'));if(typeof setEduMood==='function')setEduMood('welcome');if(document.querySelector('#dictation-inline')?.textContent.startsWith('Ouvindo'))announceDictation('Ditado encerrado. Você pode tentar novamente.');};
 try{recognition.start();}catch{activeDictation=null;notify('Não foi possível iniciar o ditado.');}
}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&activeDictation){e.preventDefault();endDictation();announceDictation('Ditado interrompido.');}});
document.addEventListener('visibilitychange',()=>{if(document.hidden)endDictation();});
document.addEventListener('click',e=>{const button=e.target.closest('[data-action]');if(!button)return;
 const action=button.dataset.action;
 if(action==='quick-dictate')startDirectDictation(button.dataset.target,button);
 if(action==='quick-entry-voice'){
  const fields=Array.from(document.querySelectorAll('#auth-form input[name="name"],#auth-form input[name="email"]'));
  const field=fields.find(f=>!f.value)||fields[0];
  if(!field){notify('Nesta etapa, escolha seu perfil ou use o campo seguro de senha.');return;}
  field.id='entry-'+field.name;startDirectDictation(field.id,button);
 }
 if(action==='stop-dictation')endDictation();
 if(['entry-back','logout','workspace-close'].includes(action))endDictation();
});

