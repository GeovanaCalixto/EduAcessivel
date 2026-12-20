'use strict';
let classDraft=null;
function parseClassRequest(message){const m=message.match(/(?:criar|cadastrar|nova)\s+(?:uma\s+)?turma\s+(.+)/i);if(!m)return {title:'',subject:''};const parts=m[1].trim().split(/\s+(?:de|disciplina)\s+/i);return {title:parts[0].replace(/^["“]|["”]$/g,'').trim().slice(0,100),subject:(parts[1]||'').replace(/^["“]|["”]$/g,'').trim().slice(0,100)};}
function announceEdu(){const live=document.querySelector('#announcer');if(live)live.textContent=workspaceMessage;}
function classPrompt(){if(!classDraft.title)return 'Como você quer chamar a turma?';if(!classDraft.subject)return `Qual é a disciplina da turma “${classDraft.title}”?`;return `Vamos criar a turma “${classDraft.title}”, de ${classDraft.subject}? Confira os dados antes de confirmar.`;}
function beginClassConversation(message=''){if(data.user.role!=='teacher')return;classDraft={...parseClassRequest(message),requestId:crypto.randomUUID(),saving:false};page='home';workspaceMessage=classPrompt();render();document.querySelector('#workspace-chat')?.focus();announceEdu();}
function classFlowActions(){return `${classDraft.title&&classDraft.subject?button(classDraft.saving?'Criando…':'Confirmar criação','confirm-class',classDraft.saving?'disabled aria-busy="true"':'','primary'):''}${button('Corrigir dados','edit-class',classDraft.saving?'disabled':'','ghost')}${button('Cancelar','cancel-class',classDraft.saving?'disabled':'','ghost')}`;}
function classConversationAction(message,ready=false){
 let text=String(message).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/^(?:edu[, ]+|por favor[, ]+)+/,'').replace(/[, ]*por favor[.!?]*$/,'').replace(/[.!?,]+$/,'').replace(/\s+/g,' ');
 text=text.replace(/^(?:eu quero|quero|pode|poderia) /,'');
 if(/^(?:cancelar|cancele|cancelar criacao|cancelar a criacao|cancelar turma)$/.test(text))return 'cancel';
 if(/^(?:corrigir(?: os)? dados|revisar(?: os)? dados|editar(?: os)? dados|corrigir|revisar)$/.test(text))return 'edit';
 if(/^(?:confirmar|confirme|confirma|confirmo)(?: (?:a )?criacao| (?:a )?turma)?(?:[,]? (?:e )?(?:enviar|salvar))?$/.test(text)||/^(?:salvar|salve|enviar|envie|prosseguir|prossiga|continuar|continue|criar)$/.test(text)||ready&&/^(?:sim|isso|isso mesmo)$/.test(text))return 'confirm';
 return null;
}
function reviseClassDraft(){classDraft.title='';classDraft.subject='';workspaceMessage=classPrompt();render();document.querySelector('#workspace-chat')?.focus();announceEdu();}
async function commitClass(){if(!classDraft||classDraft.saving||!classDraft.title||!classDraft.subject)return;classDraft.saving=true;render();try{const uid=data.user.id;const draft={...classDraft};const result=await api('classes',{title:draft.title,subject:draft.subject,requestId:draft.requestId});if(data?.user.id!==uid)return;accept(result);const created=data.classes.find(c=>c.title===draft.title&&c.subject===draft.subject);classDraft=null;workspaceMessage=`Turma “${draft.title}” criada.${created?' Código de entrada: '+created.code+'.':''} Quer preparar uma aula?`;render();setEduMood('celebrate');document.querySelector('#workspace-chat')?.focus();announceEdu();}catch(error){if(classDraft)classDraft.saving=false;workspaceMessage=error.message+' Seus dados continuam aqui para tentar novamente.';render();announceEdu();}}
function handleClassMessage(message){
 if(!classDraft)return false;if(classDraft.saving)return true;
 const text=(typeof eduSpelledText==='function'?eduSpelledText(message):message).trim(),ready=!!(classDraft.title&&classDraft.subject),action=classConversationAction(text,ready);
 if(action==='cancel'){classDraft=null;workspaceMessage='Tudo bem. O que você quer fazer agora?';render();announceEdu();return true;}
 if(action==='edit'){reviseClassDraft();return true;}
 if(action==='confirm'){if(ready)commitClass();else{workspaceMessage='Ainda precisamos completar os dados. '+classPrompt();render();announceEdu();}return true;}
 if(/^(?:como|por que|o que|explique)\b/i.test(text)){workspaceMessage=ready?'Confira o nome e a disciplina. Para salvar, diga ou escreva "confirmar criação", "salvar", "enviar" ou "prosseguir". Para revisar, use "corrigir dados".':classPrompt();render();announceEdu();return true;}
 if(text.length>100||!text){workspaceMessage='Use entre 1 e 100 caracteres para este dado.';render();announceEdu();return true;}
 if(!classDraft.title)classDraft.title=text;else if(!classDraft.subject)classDraft.subject=text;else{workspaceMessage='Diga ou escreva "confirmar criação", "salvar", "enviar" ou "prosseguir" para salvar, ou "corrigir dados" para revisar.';render();announceEdu();return true;}
 workspaceMessage=classPrompt();render();document.querySelector('#workspace-chat')?.focus();announceEdu();return true;
}

document.addEventListener('click',e=>{const b=e.target.closest('[data-action]');if(!b||b.disabled)return;
 if(b.dataset.action==='class-conversation')beginClassConversation();
 if(b.dataset.action==='confirm-class')commitClass();
 if(b.dataset.action==='edit-class'&&classDraft&&!classDraft.saving)reviseClassDraft();
 if(b.dataset.action==='cancel-class'){classDraft=null;workspaceMessage='Tudo bem. O que você quer fazer agora?';render();announceEdu();}
 if(b.dataset.action==='local-ai-status'){api('ai-status').then(status=>openModal('IA na nuvem',`<p>${esc(status.message)}</p><p>Modelo configurado: <strong>${esc(status.model)}</strong></p><p class="notice">A busca textual e os recursos de acessibilidade continuam disponíveis sem IA. A configuração da conexão é feita pelo responsável pela plataforma.</p>`)).catch(error=>notify(error.message));}
});
