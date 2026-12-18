'use strict';
function assistantControlIntent(text){const n=text.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[.!]+$/,'').trim();
 const age=/^tenho (\d{1,3}) anos$/.exec(n);if(age)return {studyProfile:{age:Number(age[1])}};
 const subject=/^minha disciplina (?:e|eh) (.+)$/.exec(n);if(subject)return {studyProfile:{subject:subject[1]}};
 const year=/^(?:meu ano (?:e|eh)|estou no) (.+)$/.exec(n);if(year)return {studyProfile:{schoolYear:year[1]}};
 if(/^(?:quero )?(?:sair(?: da conta)?|desconectar|encerrar (?:a )?sessao)$/.test(n))return {action:'logout'};
 if(/^(?:(?:quero|ative|ativar|usar|use|ligue|ligar|coloque|colocar|mude para) )?(?:o )?alto contraste$/.test(n))return {preferences:{contrast:true}};
 if(/^(?:quero )?(?:desativar|desative|desligar|desligue|remover|remova|tirar|tire)(?: o)? alto contraste$/.test(n))return {preferences:{contrast:false}};
 if(/^(?:quero )?(?:aumentar|aumente|ampliar|amplie)(?: a| o)? (?:fonte|texto|letra)$/.test(n))return {action:'font-up'};
 if(/^(?:quero )?(?:diminuir|diminua|reduzir|reduza)(?: a| o)? (?:fonte|texto|letra)$/.test(n))return {action:'font-down'};
 if(/^(?:quero )?(?:reduzir|reduza|desativar|desative)(?: os| as)? (?:movimentos|animacoes)$/.test(n))return {preferences:{reduced:true}};
 if(/^(?:quero )?(?:ocultar|oculte|esconder|esconda)(?: o)? (?:edu|mascote)$/.test(n))return {preferences:{mascot:'hidden'}};
 if(/^(?:quero )?(?:mostrar|mostre|exibir|exiba)(?: o)? (?:edu|mascote)$/.test(n))return {preferences:{mascot:'growing'}};
 if(/^(?:quero )?(?:ativar|ative|mostrar|mostre)(?: as)? conquistas$/.test(n))return {preferences:{rewards:true}};
 if(/^(?:quero )?(?:desativar|desative|ocultar|oculte)(?: as)? conquistas$/.test(n))return {preferences:{rewards:false}};
 return null;
}
async function executeAssistantControl(control){if(control.action==='logout'){await api('logout',{});closeModal();const dialog=document.querySelector('#modal');if(dialog)dialog.innerHTML='';eduTaskDraft=null;calendarDay='';calendarMonth='';mailboxUnread=0;mailboxLatest='';mailboxOwner='';mailboxMessageId='';attendanceEventId='';endDictation();stopNaturalVoice();data=null;workspaceMessage='';workspaceSources=[];workspaceHistory=[];workspaceHistoryContext='';workspaceValidation='';workspaceBusy=false;workspaceFollowLive=false;workspaceStudyMode=false;classDraft=null;entryMessage='';draft={};chat=[];page='home';welcomeStage='welcome';render(true);notify('Você saiu da conta.');return;}
 if(control.studyProfile){const current=data.studyProfile||{},updates=control.studyProfile;const body={schoolYear:current.school_year||'',subject:current.subject||'',age:current.age??'',...updates};if(!('age'in updates))body.stage=current.stage;accept(await api('study-profile',body));workspaceMessage='Pronto. Atualizei sua preferência de estudo. Seus recursos de acessibilidade continuam disponíveis.';render();document.querySelector('#announcer').textContent=workspaceMessage;return;}
 let next={...prefs,...control.preferences};if(control.action==='font-up'||control.action==='font-down'){const sizes=[1,1.15,1.3,1.5];const index=Math.max(0,sizes.indexOf(Number(prefs.scale)));next.scale=sizes[Math.max(0,Math.min(sizes.length-1,index+(control.action==='font-up'?1:-1)))];}
 accept(await api('preferences',{preferences:next}));workspaceMessage='Pronto. Seu apoio foi atualizado. Você pode pedir outro ajuste quando quiser.';render();document.querySelector('#announcer').textContent=workspaceMessage;document.querySelector('#workspace-chat')?.focus();
}
