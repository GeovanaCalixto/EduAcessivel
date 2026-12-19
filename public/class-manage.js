'use strict';
let eduClassRenameBusy=false;
function eduClassRenameIntent(text){
 const raw=String(text).trim().replace(/^(?:edu[,\s]+|por favor[,\s]+)+/i,'').replace(/^(?:(?:eu )?quero |(?:voc[eê] )?pode |poderia |gostaria de )/i,'');
 const named=/^(?:edite|editar|altere|alterar|mude|mudar|troque|trocar)\s+(?:o )?nome\s+(?:da|de)\s+(.+?)\s+(?:para|pra|por)\s+([\s\S]+)$/i.exec(raw);
 const direct=/^(?:renomeie|renomear|renomeia|edite|editar|altere|alterar)\s+(?:a )?(turma\s+.+?)\s+(?:para|pra)\s+([\s\S]+)$/i.exec(raw);
 const match=named||direct;if(!match)return null;
 const clean=value=>value.trim().replace(/[,\s]+(?:e )?(?:enviar|envie|pode enviar)[.!?]*$/i,'').replace(/[.!?]+$/,'').trim().replace(/^["“]|["”]$/g,'');
 return {target:clean(match[1]),title:clean(match[2])};
}
async function renameEduClass(request){
 if(data?.user.role!=='teacher'||eduClassRenameBusy)return;
 if(!request.title||request.title.length>100){notify('O novo nome precisa ter entre 1 e 100 caracteres.');return;}
 if(typeof eduTaskDraft!=='undefined'&&eduTaskDraft||typeof classDraft!=='undefined'&&classDraft){notify('Conclua ou cancele a operação em andamento antes de editar a turma.');return;}
 const uid=data.user.id;eduClassRenameBusy=true;notify('Estou conferindo a turma para salvar o novo nome.');
 try{const fresh=await api('state');if(data?.user.id!==uid)return;if(fresh.user?.id!==uid)throw Error('A conta ativa mudou. Entre novamente no perfil do professor.');accept(fresh);
 const target=eduCommandText(request.target),exact=data.classes.filter(c=>eduCommandText(c.title)===target),matches=exact.length?exact:typeof eduMatchClass==='function'?eduMatchClass(request.target):[];
 if(matches.length!==1){notify(matches.length?'Encontrei mais de uma turma com esse nome. Escolha Editar turma na turma desejada.':'Não encontrei essa turma. Use o nome que aparece em Minhas turmas.');return;}
 const group=matches[0],result=await api('class-edit',{id:group.id,title:request.title,subject:group.subject});if(data?.user.id!==uid)return;
 const saved=result.classes?.find(c=>c.id===group.id);if(saved?.title!==request.title)throw Error('O novo nome ainda não foi confirmado pelo servidor.');accept(result);page='classes';workspaceMessage=`Pronto! Alterei o nome de “${group.title}” para “${saved.title}”.`;workspaceSources=[];workspaceValidation='';render();notify('Nome da turma salvo.');if(typeof eduSpeakIfEnabled==='function')eduSpeakIfEnabled();
 }catch(e){notify('Não consegui salvar o nome da turma: '+e.message);}finally{eduClassRenameBusy=false;}
}
function eduClassManageCommand(text){if(data?.user.role!=='teacher')return false;const request=eduClassRenameIntent(text);if(!request)return false;renameEduClass(request);return true;}
document.addEventListener('click',async e=>{const b=e.target.closest('[data-action]');if(!b||!data)return;const c=data.classes.find(c=>c.id===b.dataset.id);try{if(b.dataset.action==='class-edit'&&c)formModal('Editar turma','class-edit',`<input type="hidden" name="id" value="${esc(c.id)}">`+field('Nome da turma','title','text',c.title,'required maxlength="100"')+field('Disciplina','subject','text',c.subject,'required maxlength="100"'),'Salvar alterações');if(b.dataset.action==='class-remove'&&c)formModal('Excluir turma','class-delete',`<input type="hidden" name="id" value="${esc(c.id)}"><p>Excluir ${esc(c.title)} remove definitivamente as aulas, PDFs, textos, transcrições, mensagens e registros de presença desta turma. As contas dos alunos são mantidas.</p>`+field('Digite EXCLUIR para confirmar','confirmation','text','','required pattern="EXCLUIR"'),'Excluir turma definitivamente');}catch(e){notify(e.message);}});
