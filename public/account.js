'use strict';
function accountDeletionPanel(){return `<section class="card section-head" aria-labelledby="delete-account-title"><h2 id="delete-account-title">Excluir minha conta</h2><p>Para recomeçar o cadastro com o mesmo e-mail, você pode excluir a conta atual. A exclusão é definitiva.</p>${button('Excluir minha conta','delete-account','','ghost')}</section>`;}
function showAccountDeletion(){
 if(!data)return;
 endDictation();stopNaturalVoice();
 const teacher=data.user.role==='teacher';
 openModal('Excluir minha conta',`<form id="delete-account-form"><p>Você vai excluir a conta <strong>${esc(data.user.email)}</strong>.</p><p id="delete-account-impact">${teacher?'Suas turmas, aulas, materiais, presenças e mensagens vinculadas também serão excluídos. Os alunos perderão os vínculos e os registros dessas turmas; as contas deles serão mantidas.':'Seu perfil, materiais pessoais, vínculos com turmas, pedidos, mensagens e respostas de atividades serão excluídos. As turmas e as contas de outras pessoas serão mantidas.'}</p><p>Você poderá cadastrar este e-mail novamente e escolher Estudante ou Professor. A exclusão não pode ser desfeita.</p><label class="field">Senha atual<input type="password" name="password" required maxlength="128" autocomplete="current-password" aria-describedby="delete-account-impact"></label><label class="check"><input type="checkbox" name="confirmation" value="EXCLUIR" required>Entendi e quero excluir minha conta definitivamente.</label><p id="delete-account-error" class="error" role="alert" hidden></p><div class="row"><button type="button" class="btn ghost" data-action="close-modal">Cancelar</button><button type="submit" class="btn primary">Excluir definitivamente</button></div></form>`);
}
document.addEventListener('click',event=>{if(event.target.closest('[data-action="delete-account"]')){event.preventDefault();showAccountDeletion();}});
document.addEventListener('submit',async event=>{
 if(event.target.id!=='delete-account-form')return;
 event.preventDefault();event.stopImmediatePropagation();
 const form=event.target,submit=form.querySelector('[type=submit]'),error=form.querySelector('#delete-account-error');
 if(submit.disabled||!form.reportValidity())return;
 submit.disabled=true;error.hidden=true;
 try{
  const values=Object.fromEntries(new FormData(form));
  await api('delete-account',values);
  form.reset();endDictation();stopNaturalVoice();closeModal();
  eduTaskDraft=null;calendarDay='';calendarMonth='';mailboxUnread=0;mailboxLatest='';mailboxOwner='';mailboxMessageId='';attendanceEventId='';data=null;draft={};chat=[];page='home';selected=null;step=0;authMode='register';guided=false;
  workspaceMessage='';workspaceSources=[];workspaceHistory=[];workspaceHistoryContext='';workspaceBusy=false;workspaceFollowLive=false;workspaceStudyMode=false;workspaceValidation='';classDraft=null;entryMessage='';welcomeStage='welcome';
  render(true);notify('Conta excluída. Você pode começar um novo cadastro com o mesmo e-mail.');
 }catch(e){error.textContent=e.message;error.hidden=false;submit.disabled=false;}
},true);
