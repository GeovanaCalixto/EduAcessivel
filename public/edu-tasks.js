'use strict';
let eduTaskDraft=null;
function eduComposerInput(id,placeholder){return typeof eduTaskDraft!=='undefined'&&['text','lesson','message'].includes(eduTaskDraft?.kind)&&['content','message'].includes(eduTaskStage())?`<textarea id="${id}" name="message" required maxlength="${eduTaskDraft.kind==='message'?4000:100000}" placeholder="${esc(placeholder)}" aria-label="${eduTaskDraft.kind==='message'?'Texto da mensagem':'Texto do material'}" lang="pt-BR"></textarea>`:`<input id="${id}" name="message" required maxlength="2000" autocomplete="off" placeholder="${esc(placeholder)}">`;}

function eduNamedMatch(text,title,label){const n=eduCommandText(text),name=eduCommandText(title),phrase=name.startsWith(label+' ')?name:label+' '+name,escaped=phrase.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');return n===name||new RegExp('\\b'+escaped+'(?=$|[\\s,.!?;:])').test(n);}
function eduMatchClass(text){return data.classes.filter(c=>eduNamedMatch(text,c.title,'turma'));}
function eduMatchLesson(text){return data.lessons.filter(l=>eduNamedMatch(text,l.title,'aula'));}
function eduTaskStage(task=eduTaskDraft){if(!task)return '';if(task.kind==='library-query')return !task.classId?'class':'query';if(['message','attendance'].includes(task.kind))return eduCommsTaskStage(task);if(task.kind==='schedule-select')return 'schedule-select';if(task.kind==='schedule-delete')return 'review';if(!task.personal&&!task.classId)return 'class';if(task.lessonRequested&&!task.lessonResolved)return 'lesson';if(!task.title)return 'title';if(task.kind==='schedule')return !task.date?'date':!task.time?'time':'review';return task.kind==='pdf'?!task.file?'file':'review':!task.content?'content':'review';}
function eduTaskPrompt(){const t=eduTaskDraft,stage=eduTaskStage();if(!t)return '';
 if(t.kind==='library-query'&&t.classId)return 'Qual assunto você quer consultar nos materiais dessa turma?';
 const group=data.classes.find(c=>c.id===t.classId),linked=data.lessons.find(l=>l.id===t.lessonId),where=t.personal?'Material pessoal, acessível somente por você.':`Turma: ${group?.title||''}.${linked?' Aula: '+linked.title+'.':''}`;
 if(['message','attendance'].includes(t.kind)){const prompt=eduCommsTaskPrompt(t);if(prompt)return prompt;}
 if(stage==='schedule-select')return 'Qual agendamento você quer alterar? Responda com o número:\n\n'+t.options.map((e,i)=>`${i+1}. ${e.title} — ${e.class_title}, ${eduDayLabel(eduLocalDay(e.starts_at))}, às ${eduTime(e.starts_at)}`).join('\n');
 if(stage==='class')return 'Qual turma? Diga ou escreva o nome ou o número:\n\n'+data.classes.map((c,i)=>`${i+1}. ${c.title} — ${c.subject}`).join('\n');
 if(stage==='lesson'){const options=data.lessons.filter(l=>l.class_id===t.classId);return 'Qual aula dessa turma deve receber o material? Responda com o nome ou número, ou diga "toda a turma".\n\n'+(options.map((l,i)=>`${i+1}. ${l.title}`).join('\n')||'Essa turma ainda não tem aulas cadastradas. Você pode vincular o material a toda a turma.');}
 if(stage==='title')return t.kind==='schedule'||t.kind==='lesson'?'Qual é o título da aula?':'Qual título você quer dar ao material?';
 if(stage==='date')return 'Em qual data? Use hoje, amanhã ou dia/mês/ano. Exemplo: 18/12/2026.';
 if(stage==='time')return 'Qual é o horário de início? Exemplo: 19:30. Os horários são de São Paulo.';
 if(stage==='file')return 'Escolha o PDF pelo botão Anexar PDF abaixo. O navegador precisa que você selecione o arquivo do dispositivo. Limite: 5 MB.';
 if(stage==='content')return t.kind==='lesson'?'Dite, digite ou cole o conteúdo da aula. Ela será salva como planejada.':'Dite, digite ou cole o texto do material. Você também pode importar um arquivo .txt pelo botão abaixo.';
 if(t.kind==='schedule-delete')return `## Cancelar agendamento\n\n${t.title}\n\n${where}\n\n${eduDayLabel(t.date)}, às ${t.time}.\n\nDiga "confirmar cancelamento" para remover somente este agendamento. As marcações de presença deste agendamento serão removidas. A aula e os materiais serão mantidos.`;
 return `## Confira antes de salvar\n\n**${t.title}**\n\n${where}\n\n`+(t.kind==='schedule'?`${eduDayLabel(t.date)}, às ${t.time}. Duração: ${t.duration} minutos.\n\n`:t.kind==='pdf'?`Arquivo: ${t.file.name}. O texto do PDF será preparado automaticamente para o Edu.${t.supplement?' Complemento: '+t.supplement.slice(0,500):' Sem complemento textual — o PDF sozinho é suficiente.'}\n\n`:`${t.content.slice(0,700)}${t.content.length>700?'…':''}\n\n`)+(t.personal?'Não validado pela escola ou professor.\n\n':'')+'Diga ou escreva "salvar", "confirmar" ou "enviar". Para revisar, use "corrigir dados".';
}
function eduTaskActions(){const t=eduTaskDraft;if(!t)return '';const ready=eduTaskStage()==='review';if(t.kind==='library-query')return button('Cancelar consulta','edu-task-cancel','','ghost');return `<div class="edu-task-actions">${ready?button(t.saving?'Salvando…':t.kind==='schedule-delete'?'Confirmar cancelamento':t.kind==='message'?'Confirmar e enviar':'Confirmar e salvar','edu-task-save',t.saving?'disabled':'','primary'):''}${t.kind==='pdf'?`<label class="btn ghost">Anexar PDF<input id="edu-task-file" type="file" accept="application/pdf,.pdf" ${t.saving?'disabled':''}></label><label class="field">Texto complementar — opcional<textarea id="edu-pdf-supplement" maxlength="100000" ${t.saving?'disabled':''}>${esc(t.supplement||'')}</textarea></label>${button('Ditar complemento','dictate','data-target="edu-pdf-supplement"','ghost')}`:t.kind==='text'?`<label class="btn ghost">Importar .txt<input id="edu-task-file" type="file" accept="text/plain,.txt" ${t.saving?'disabled':''}></label>`:''}${button('Corrigir dados','edu-task-edit',t.saving?'disabled':'','ghost')}${button('Cancelar','edu-task-cancel',t.saving?'disabled':'','ghost')}</div>`;}
function renderEduTask(){workspaceMessage=eduTaskPrompt();workspaceSources=[];workspaceValidation='';page='home';render();document.querySelector('#workspace-chat')?.focus();const live=document.querySelector('#announcer');if(live){const response=document.querySelector('.edu-response');live.textContent=response?.innerText||response?.textContent||workspaceMessage;}}
function beginEduTask(kind,message='',existing=null){
 if(!data)return;
 if(eduTaskDraft||typeof classDraft!=='undefined'&&classDraft){notify('Conclua ou cancele a operação atual antes de começar outra.');return;}
 const personal=data.user.role==='student'&&(kind==='pdf'||kind==='text');
 if(!personal&&data.user.role!=='teacher'){notify('O calendário mostra as aulas agendadas pelos seus professores.');return;}
 if(!personal&&!data.classes.length){notify('Crie uma turma antes de adicionar materiais ou agendar aulas.');return;}
 const matches=eduMatchClass(message),lessons=eduMatchLesson(message).filter(l=>matches.length!==1||l.class_id===matches[0].id),lesson=lessons.length===1?lessons[0]:null;
 const classId=lesson?.class_id||(matches.length===1?matches[0].id:!(/\bturma\b/.test(eduCommandText(message)))&&data.classes.length===1?data.classes[0].id:'');
 const quoted=/["“]([^"”]+)["”]/.exec(message),colon=message.indexOf(': '),titleMatch=/aula(?: de)?\s+(.+?)(?=\s+(?:para (?:a )?turma|na turma|da turma|hoje|amanh[ãa]|dia|em \d|[àa]s \d)|$)/i.exec(message);
 const duration=/(\d+)\s*minutos?/i.exec(message);
 const lessonRequested=!personal&&['pdf','text'].includes(kind)&&/\baula\b/.test(eduCommandText(message));
 eduTaskDraft={kind,personal,classId:personal?'':classId,lessonId:lesson?.id||'',lessonRequested,lessonResolved:!!lesson||!lessonRequested,requestText:message,title:quoted?.[1]||lesson?.title||(kind==='schedule'?titleMatch?.[1]||'':''),content:kind==='text'&&colon>=0?message.slice(colon+2).trim():'',date:eduParseDay(message),time:eduParseTime(message),duration:duration?Number(duration[1]):60,file:null,supplement:'',requestId:crypto.randomUUID(),saving:false};
 if(existing)Object.assign(eduTaskDraft,{id:existing.id,classId:existing.class_id,lessonId:existing.lesson_id||'',title:existing.title,date:kind==='schedule-delete'?eduLocalDay(existing.starts_at):eduParseDay(message)||eduLocalDay(existing.starts_at),time:kind==='schedule-delete'?eduTime(existing.starts_at):eduParseTime(message)||'',duration:duration?Number(duration[1]):Math.round((Date.parse(existing.ends_at)-Date.parse(existing.starts_at))/60000)});
 closeModal();renderEduTask();
}
function eduTaskAction(text){const n=eduCommandText(text).replace(/^(?:quero|pode) /,'');if(/^(?:confirmar(?: (?:e salvar|e enviar|criacao|agendamento|cancelamento))?|confirmo|salvar|salve|enviar|envie|prosseguir|continuar)$/.test(n))return 'save';if(/^(?:corrigir(?: os)? dados|revisar(?: os)? dados|editar(?: os)? dados)$/.test(n))return 'edit';if(/^(?:cancelar|cancele)$/.test(n))return 'cancel';return null;}
function editEduTask(){const t=eduTaskDraft;if(!t||t.saving)return;if(['message','attendance'].includes(t.kind)){reviseEduCommsTask(t);return;}if(t.kind==='schedule-delete'){cancelEduTask();return;}Object.assign(t,{title:'',classId:t.personal?'':data.classes.length===1?data.classes[0].id:'',lessonId:'',lessonResolved:!t.lessonRequested,...(t.kind==='schedule'?{date:'',time:''}:{content:t.content})});renderEduTask();}
function cancelEduTask(){if(eduTaskDraft?.saving)return;eduTaskDraft=null;workspaceMessage='Operação cancelada. O que você quer fazer agora?';render();}
function handleEduTaskMessage(message){const t=eduTaskDraft;if(!t)return false;if(t.saving)return true;const action=eduTaskAction(message);if(action==='cancel'){cancelEduTask();return true;}if(action==='edit'){editEduTask();return true;}if(action==='save'){if(eduTaskStage()==='review')saveEduTask();else renderEduTask();return true;}
 const text=message.trim(),stage=eduTaskStage();
 if(t.kind==='library-query')return handleLibraryQueryData(text,t);
 if(t.kind==='pdf'){const extra=/^(?:adicione |adicionar )?(?:complemento(?: textual)?|texto complementar)[: ]+([\s\S]+)$/i.exec(text);if(extra){t.supplement=extra[1].slice(0,100000);renderEduTask();return true;}}
 if(['message','attendance'].includes(t.kind)&&handleEduCommsTaskData(text,t))return true;
 if(stage==='schedule-select'){const e=/^\d+$/.test(text)?t.options[Number(text)-1]:null;if(!e){notify('Escolha o número de um dos agendamentos listados.');return true;}const request=t.requestText;eduTaskDraft=null;beginEduTask('schedule',request,e);return true;}
 if((['review','file'].includes(stage)&&/^(?:como|por que|o que|explique)\b/.test(eduCommandText(text)))||/^(?:como (?:salvar|confirmar|enviar|anexar|agendar)|o que falta)\b/.test(eduCommandText(text))){renderEduTask();return true;}
 if(stage==='class'){const matches=eduMatchClass(text),n=Number(text);const group=/^\d+$/.test(text)?data.classes[n-1]:matches.length===1?matches[0]:null;if(!group){notify('Escolha uma das turmas listadas; não salvei nada.');return true;}t.classId=group.id;if(t.kind==='message'){const people=eduPeopleForClass(t.classId),matched=eduFindPeople(t.requestText,people);t.recipient=matched.length===1?matched[0].id:people.length===1&&!eduMessageNamesRecipient(t.requestText)?people[0].id:'';}if(t.lessonRequested){const options=eduMatchLesson(t.requestText).filter(l=>l.class_id===group.id);if(options.length===1){t.lessonId=options[0].id;t.lessonResolved=true;if(!t.title)t.title=options[0].title;}}}
 else if(stage==='lesson'){if(/^(?:toda a turma|toda turma|sem aula)$/i.test(text)){t.lessonId='';t.lessonResolved=true;}else{const options=data.lessons.filter(l=>l.class_id===t.classId),matches=options.filter(l=>eduNamedMatch(text,l.title,'aula')),chosen=/^\d+$/.test(text)?options[Number(text)-1]:matches.length===1?matches[0]:null;if(!chosen){notify('Escolha uma aula listada ou diga toda a turma.');return true;}t.lessonId=chosen.id;t.lessonResolved=true;if(!t.title)t.title=chosen.title;}}
 else if(stage==='title'){if(!text||text.length>150){notify('Use um título entre 1 e 150 caracteres.');return true;}t.title=text;}
 else if(stage==='date'){const day=eduParseDay(text);if(!day){notify('Informe uma data válida, por exemplo 18/12/2026.');return true;}t.date=day;const time=eduParseTime(text);if(time)t.time=time;}
 else if(stage==='time'){const time=eduParseTime(text);if(!time){notify('Informe um horário válido, por exemplo 19:30.');return true;}t.time=time;}
 else if(stage==='content'){if(!text||text.length>100000){notify('O texto deve ter entre 1 e 100.000 caracteres.');return true;}t.content=text;}
 else if(stage==='review'&&t.kind==='schedule'&&/dura[cç][aã]o/i.test(text)){const m=/\d+/.exec(text);if(!m||+m[0]<15||+m[0]>480){notify('Use duração de 15 a 480 minutos.');return true;}t.duration=+m[0];}
 else{notify('Use salvar, corrigir dados ou cancelar. Para arquivos, use o botão de anexar.');return true;}
 renderEduTask();return true;
}
async function saveEduTask(){const t=eduTaskDraft;if(!t||t.saving||eduTaskStage()!=='review')return;t.saving=true;renderEduTask();const uid=data.user.id;
 try{
  let route,payload;
  if(t.kind==='message'){route='messages-send';payload={classId:t.classId,recipient:t.recipient,eventId:t.eventId,message:t.message,requestId:t.requestId};}
  else if(t.kind==='attendance'){route='attendance';payload={eventId:t.eventId,studentId:t.studentId,status:t.status};}
  else if(t.kind==='schedule-delete'){route='schedule-delete';payload={id:t.id,confirmation:'CANCELAR'};}
  else if(t.kind==='schedule'){route='schedule-save';payload={id:t.id,requestId:t.requestId,classId:t.classId,lessonId:t.lessonId,title:t.title,date:t.date,time:t.time,duration:t.duration};}
  else if(t.kind==='lesson'){route='lessons';payload={classId:t.classId,title:t.title,content:t.content,description:'Aula preparada pelo professor',question:'',answer:''};}
  else if(t.kind==='text'){route=t.personal?'personal-materials':'materials';payload={title:t.title,content:t.content,classId:t.classId,lessonId:t.lessonId,authorized:true,requestId:t.requestId};}
  else{const bytes=new Uint8Array(await t.file.arrayBuffer());let binary='';for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));route=t.personal?'personal-pdf':'pdf-upload';payload={title:t.title,classId:t.classId,lessonId:t.lessonId,filename:t.file.name,base64:btoa(binary),supplement:t.supplement||'',requestId:t.requestId};}
  const result=await api(route,payload);if(data?.user.id!==uid)return;accept(result);eduTaskDraft=null;
  if(t.kind==='message'){page='mailbox';mailboxTab='sent';mailboxMessageId='';workspaceMessage='Mensagem enviada à caixa postal do destinatário.';}
  else if(t.kind==='attendance'){attendanceEventId=t.eventId;page='attendance';workspaceMessage='Presença atualizada pelo professor. O registro já aparece no calendário do aluno.';}
  else if(t.kind.startsWith('schedule')){calendarDay=t.date;calendarMonth=t.date.slice(0,7);page='calendar';workspaceMessage=(t.kind==='schedule-delete'?'Agendamento cancelado.':'Aula agendada. Os alunos vinculados à turma poderão vê-la no calendário.')+'\n\n'+calendarSummary(t.date);}
  else if(t.kind==='lesson'){page='lessons';workspaceMessage='Aula salva como planejada. Você pode dizer "agendar aula" para colocá-la no calendário.';}
  else{page=t.personal?'study':'materials';workspaceMessage=(t.personal?'Material pessoal salvo, não validado pela escola ou professor.':'Material adicionado à biblioteca da turma.')+(t.kind==='pdf'?' PDF salvo. Consulte o estado da leitura e a turma na biblioteca.':'');}
  render();eduSpeakIfEnabled();notify(t.kind==='message'?'Mensagem enviada.':t.kind==='attendance'?'Chamada atualizada.':t.kind.startsWith('schedule')?'Calendário atualizado.':t.kind==='lesson'?'Aula salva.':'Material salvo.');
 }catch(error){if(data?.user.id!==uid)return;t.saving=false;workspaceMessage=error.message+' Os dados continuam aqui para você corrigir ou tentar novamente.';render();notify(error.message);}
}
function eduWorkspaceRequest(text){const n=eduCommandText(text).replace(/^(?:quero|gostaria de|pode) /,'');
 if(/^(?:mudar|mude|muda|alterar|altere|remarcar|remarque|reagendar|reagende)\b/.test(n)&&/horario|aula|agendamento/.test(n)||/^sabe (?:a )?turma\b/.test(n)&&/\b(?:muda|mude|alterar|altere)\b/.test(n))return 'reschedule';
 if(/^(?:agendar|agende|marcar|marque|programar|programe) (?:uma )?aula\b/.test(n))return 'schedule';
 if(/^(?:criar|crie|preparar|prepare|cadastrar|cadastre|adicionar|adicione) (?:uma )?aula\b/.test(n))return 'lesson';
 if(/^(?:adicionar|adicione|acrescentar|acrescente|anexar|anexe|enviar|envie)\b/.test(n)&&/\b(?:pdf|arquivo|texto|material)\b/.test(n))return /\bpdf\b/.test(n)?'pdf':'text';
 if(/^(?:calendario|agenda|(?:abrir|abra|mostrar|mostre|ver|consultar|acesse|acessar)(?: o| meu)? (?:calendario|agenda)|como (?:esta|ta)(?: o| meu)? (?:calendario|agenda)|quais (?:as )?(?:minhas )?aulas(?: eu)? tenho|(?:minhas|quais) aulas (?:de )?(?:hoje|amanha)|em quais turmas.*(?:aula|hoje))/.test(n))return 'calendar';
 return null;
}
function eduAccountQuery(text){const n=eduCommandText(text);return /^(?:quantas turmas|quais (?:sao )?(?:as )?minhas turmas|qual (?:e )?(?:o )?nome d(?:a|as|e)(?:s)? (?:minha|minhas) turmas?)/.test(n);}
async function answerEduAccountQuery(){const uid=data.user.id,result=await api('state');if(data?.user.id!==uid)return;accept(result);page='home';workspaceMessage=`## Suas turmas\n\nVocê tem ${data.classes.length} turma(s) ${data.user.role==='teacher'?'cadastrada(s)':'vinculada(s)'}.\n\n`+data.classes.map(c=>`- ${c.title} — ${c.subject}`).join('\n');workspaceSources=[];workspaceValidation='';render();eduSpeakIfEnabled();}
async function beginEduReschedule(text){if(data.user.role!=='teacher'){notify('Somente o professor responsável pode mudar o horário das aulas. Você pode consultar o calendário.');return;}if(eduTaskDraft||typeof classDraft!=='undefined'&&classDraft){notify('Conclua ou cancele a operação atual antes de alterar um horário.');return;}const uid=data.user.id,result=await api('state');if(data?.user.id!==uid)return;accept(result);const groups=eduMatchClass(text),lessons=eduMatchLesson(text);let options=(data.schedule||[]).filter(e=>(!groups.length||groups.some(c=>c.id===e.class_id))&&(!lessons.length||lessons.some(l=>l.id===e.lesson_id)));
 if(/\bturma\b/.test(eduCommandText(text))&&!groups.length){notify('Não encontrei essa turma. Use o nome como aparece em Minhas turmas.');return;}
 if(!options.length){notify('Não encontrei agendamentos para essa seleção. Você pode dizer "agendar aula".');return;}
 if(options.length===1){beginEduTask('schedule',text,options[0]);return;}
 eduTaskDraft={kind:'schedule-select',options,requestText:text,saving:false};renderEduTask();
}
function handleEduWorkspaceMessage(text,speech=false){if(!data)return false;if(typeof eduLessonManageCommand==='function'&&eduLessonManageCommand(text))return true;if(typeof eduLiveCommand==='function'&&eduLiveCommand(text))return true;if(eduTaskDraft&&['message','content','title','query'].includes(eduTaskStage())){if(!speech)return handleEduTaskMessage(text);const action=eduTaskAction(text);if(!action)return false;}if(typeof handleEduLibraryQuery==='function'&&handleEduLibraryQuery(text))return true;if(typeof handleEduClassroomRequest==='function'&&handleEduClassroomRequest(text))return true;if(eduAccountQuery(text)){answerEduAccountQuery().catch(e=>notify(e.message));return true;}const request=eduWorkspaceRequest(text);
 if(request==='reschedule'){beginEduReschedule(text).catch(e=>notify(e.message));return true;}
 if(request==='calendar'){showEduCalendar(text).catch(e=>notify(e.message));return true;}
 if(request){beginEduTask(request,text);return true;}
 if(eduTaskDraft){if(!speech)return handleEduTaskMessage(text);const action=eduTaskAction(text);if(action){const input=document.getElementById('workspace-chat');if(action==='save'&&input?.value.trim()&&(eduTaskStage()!=='review'||/^(?:enviar|envie)[.!?]*$/i.test(text.trim())))input.form?.requestSubmit();else handleEduTaskMessage(text);return true;}return false;}
 if(typeof workspaceIntent==='function'){const intent=workspaceIntent(eduCommandText(text),data.user.role);if(intent.page){page=intent.page;workspaceMessage='Aqui está. Você pode continuar conversando comigo.';workspaceSources=[];render();return true;}if(intent.action==='new-class'){beginClassConversation(text);return true;}}
 return false;
}
document.addEventListener('click',event=>{const b=event.target.closest('[data-action]');if(!b||b.disabled)return;if(b.dataset.action==='edu-task-save')saveEduTask();if(b.dataset.action==='edu-task-edit')editEduTask();if(b.dataset.action==='edu-task-cancel')cancelEduTask();if(b.dataset.action==='edu-attach-pdf')beginEduTask('pdf');});
document.addEventListener('change',async event=>{if(event.target.id!=='edu-task-file'||!eduTaskDraft||eduTaskDraft.saving)return;const t=eduTaskDraft,file=event.target.files?.[0];if(!file)return;
 try{if(t.kind==='pdf'){if(!/\.pdf$/i.test(file.name)||file.size>5*1024*1024)throw Error('Escolha um PDF de até 5 MB.');t.file=file;}else{if(file.size>100000)throw Error('Escolha um arquivo .txt de até 100 KB.');const text=await file.text();if(eduTaskDraft!==t)return;if(!text.trim())throw Error('O arquivo está vazio.');t.content=text;}
 if(!t.title)t.title=file.name.replace(/\.[^.]+$/,'').slice(0,150);renderEduTask();
 }catch(error){notify(error.message);}
});

document.addEventListener('input',event=>{if(event.target.id==='edu-pdf-supplement'&&eduTaskDraft?.kind==='pdf')eduTaskDraft.supplement=event.target.value;});
