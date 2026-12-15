'use strict';
let welcomeStage='welcome', entryModes={audio:false,voice:false}, entryMessage='';
const eduIntroduction='Olá, eu sou o Edu! Este é um espaço de aprendizagem que se adapta a você.';
function conversationTools(){return '';}
function welcomeLayout(form){
 const header=`<header class="conversation-header">${brand()}${button('Acessibilidade','public-prefs','','small ghost')}</header>`;
 const scene=`<div class="onboard-character conversation-character"><div class="character-halo" aria-hidden="true"></div>${mascot()}</div>`;
 const utilities=`<div class="conversation-utilities">${welcomeStage==='access'?button('Voltar ao início','entry-back','','small ghost')+button(guided?'Usar formulário':'Uma etapa por vez','toggle-guided','','small ghost'):''}${entryModes.audio?button('Parar áudio','stop-reading','','small ghost')+button('Escolher voz','voice-settings','','small ghost'):''}</div>`;
 const greeting=`<h2 id="edu-question">${entryMessage?esc(entryMessage):eduIntroduction}</h2><div class="conversation-suggestions">${button('Vamos começar','entry-continue','','soft')}${button('Já tenho conta','entry-existing','','ghost')}</div>`;
 const legacyComposer=`<form id="entry-chat-form" class="conversation-composer"><label for="entry-chat" class="sr-only">Sua mensagem para o Edu</label><input id="entry-chat" name="message" required maxlength="500" autocomplete="off" placeholder="Escreva aqui para começar…"><button class="composer-send" type="submit" aria-label="Enviar mensagem ao Edu">↑</button></form>`;
 return `${header}<main id="main" tabindex="-1" class="conversation-main ${welcomeStage==='access'?'conversation-access':''}"><h1 class="sr-only">${welcomeStage==='welcome'?'Converse com o Edu para começar':authMode==='register'?'Crie sua conta com o Edu':'Entre na sua conta com o Edu'}</h1>${scene}<section class="edu-conversation" aria-label="Conversa guiada com o Edu"><div class="edu-bubble"><span class="speaker-name">Edu</span>${welcomeStage==='welcome'?greeting:form}</div>${welcomeStage==='welcome'?compactComposer('entry-chat','entry-chat-form','Escreva ou fale com o Edu…'):''}${welcomeStage==='access'?`<div class="access-voice-controls">${button('Ditar resposta','quick-entry-voice','','small ghost')}${button('Ouvir ou parar','toggle-edu-audio','','small ghost')}</div>`:''}${utilities}${welcomeStage==='access'?'<p class="conversation-footnote">Sua senha fica no campo seguro, fora da conversa.</p>':''}</section></main>`;
}
function focusEntry(){document.querySelector('#main')?.focus();window.scrollTo(0,0);}
function startEntry(mode,direct=false){stash();welcomeStage='access';authMode=mode;guided=!direct;step=0;entryMessage='';render();focusEntry();if(entryModes.audio)speak(entryInstruction());}
function setEntryAudio(){entryModes.audio=!entryModes.audio;stash();render();document.querySelector('[data-action=entry-audio]')?.focus();if(entryModes.audio)speak(entryInstruction());else stopNaturalVoice();}
function setEntryVoice(){entryModes.voice=!entryModes.voice;stash();render();document.querySelector('[data-action=entry-input-voice]')?.focus();if(entryModes.voice)dictate('entry-chat');}
function entryIntent(message){const normalized=message.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
 if(/senha|password/.test(normalized))return 'secret';
 if(/criar|cadastr|comec|iniciar|nova conta/.test(normalized))return 'register';
 if(/ja tenho|entrar|login|acessar|minha conta/.test(normalized))return 'login';
 if(/ouvir|audio|escutar|fale/.test(normalized))return 'audio';
 if(/voz|ditar|falar/.test(normalized))return 'voice';
 if(/contraste|acessibilidade|apoio|letra|texto maior/.test(normalized))return 'preferences';
 if(/ler|digitar|texto|teclado/.test(normalized))return 'text';return 'help';
}
document.addEventListener('click',e=>{const control=e.target.closest('[data-action]');if(!control)return;const action=control.dataset.action;
 if(action==='entry-text'){notify('Você pode escrever, usar o teclado ou seu leitor de tela.');document.querySelector('#entry-chat, #auth-form input')?.focus();}
 if(action==='entry-audio')setEntryAudio();if(action==='entry-input-voice')setEntryVoice();
 if(action==='entry-continue')startEntry('register');if(action==='entry-existing')startEntry('login');if(action==='entry-direct')startEntry(authMode,true);
 if(action==='entry-back'){stash();welcomeStage='welcome';entryMessage='';stopNaturalVoice();render();focusEntry();}
});
document.addEventListener('submit',e=>{if(e.target.id!=='entry-chat-form')return;e.preventDefault();const message=String(new FormData(e.target).get('message')||'').trim();const intent=entryIntent(message);
 // Respostas guiadas por regras. A mensagem não é enviada a um modelo nem salva no servidor.
 if(intent==='login'||intent==='register'){startEntry(intent);return;}
 if(intent==='audio'){if(!entryModes.audio)setEntryAudio();else speak(entryInstruction());return;}
 if(intent==='voice'){setEntryVoice();return;}
 if(intent==='preferences'){openModal('Seus apoios',prefForm(),'preferences');return;}
 if(intent==='secret'){e.target.reset();entryMessage='Sua senha deve ser preenchida apenas no campo seguro. Quer entrar ou criar uma conta?';}
 else if(intent==='text')entryMessage='Podemos seguir por texto. Você quer criar sua conta ou entrar em uma que já existe?';
 else entryMessage='Posso guiar sua entrada por etapas. Escreva “criar conta”, “já tenho conta”, “ouvir” ou “usar voz”, ou escolha uma das opções.';
 render();document.querySelector('#entry-chat')?.focus();
});
