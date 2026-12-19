'use strict';
let eduTeacherReply=null,eduTeacherReplyBusy=false,eduTeacherVoiceResume=null,eduTeacherReplyPending=null;
function eduReplyWords(value){return String(value||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();}
function eduTeacherReplyIntent(text){
 let raw=String(text).trim().replace(/^(?:edu[,\s]+|por favor[,\s]+)+/i,'').replace(/^(?:(?:eu )?quero |(?:voc[eê] )?pode |poderia )/i,'');
 if(!/^(?:responder|responda|responde)\b/i.test(raw))return null;
 const send=/(?:^|[,\s.!?]+)(?:e )?(?:enviar|envie|pode enviar)[.!?]*$/i.test(raw);
 raw=raw.replace(/[,\s]+(?:e )?(?:enviar|envie|pode enviar)[.!?]*$/i,'').replace(/^(?:responder|responda|responde)\s*/i,'');
 const explicit=/\b(?:com (?:o texto|a resposta|a mensagem)(?: de)?|dizendo(?: que)?|(?:fala|fale|diga|responda) que)\s*[:,]?\s+/i.exec(raw);
 const generic=explicit||/\s+(?:com|que)\s+/i.exec(raw);
 let target=generic?raw.slice(0,generic.index):raw,body=generic?raw.slice(generic.index+generic[0].length):'';
 target=target.replace(/[,;.]?\s+que (?:ela|ele|eles|elas|perguntou|perguntaram)\b[\s\S]*$/i,'').trim();
 target=eduReplyWords(target).replace(/^(?:(?:a|ao|para|pro|pra|da|do|de|o)\s+|(?:duvida|pergunta|pedido)\s+|(?:aluna|aluno|estudante)\s+)+/,'').replace(/^(?:aluna|aluno|estudante|duvida|pergunta|pedido)$/,'');
 return {target,body:body.trim().slice(0,4000),send};
}
function eduTeacherReplyCandidates(request,help=data.help||[]){const available=help.filter(h=>h.status!=='answered');if(!request.target)return available;const words=request.target.split(' ').filter(Boolean);return available.filter(h=>{const name=eduReplyWords(h.student_name).split(' ');return words.every(word=>name.includes(word));});}
function eduReplyCommandAction(text){const n=eduReplyWords(text);if(/^(?:enviar|envie|pode enviar|confirmar|confirme|confirmar envio|salvar|salve|prosseguir)$/.test(n))return 'send';if(/^(?:cancelar|cancele|cancelar resposta|voltar)$/.test(n))return 'cancel';return null;}
function eduOpenTeacherReply(draft){
 if(data?.user.id!==draft.uid||data.user.role!=='teacher')return;eduTeacherReply=draft;
 const choices=draft.options||[],chosen=choices.find(h=>h.id===draft.id),multi=!draft.id;
 const options=multi?`<label class="field"><span class="label">Qual dúvida deseja responder?</span><select id="help-reply-choice" name="id" required><option value="">Escolha ou diga o número</option>${choices.map((h,i)=>`<option value="${esc(h.id)}">${i+1}. ${esc(h.student_name)} — ${esc(h.body.slice(0,100))}</option>`).join('')}</select></label>`:`<input type="hidden" name="id" value="${esc(draft.id)}"><p><strong>${esc(chosen?.student_name||'Estudante')}</strong>: ${esc(chosen?.body||'')}</p>`;
 formModal('Responder à dúvida do aluno','help-response',options+textarea('Sua resposta','response','id="help-response-body" required maxlength="4000"')+button('Ditar resposta','dictate','data-target="help-response-body"','ghost')+'<p>Você pode ditar a resposta e dizer “enviar”, ou corrigir o texto antes de enviar. Se houver mais de uma dúvida, diga o número primeiro.</p>','Enviar resposta');
 const field=document.getElementById('help-response-body');if(field){field.value=draft.body||'';field.focus();}
 if(typeof activeDictation!=='undefined'&&activeDictation)activeDictation.target='help-response-body';
}
async function beginEduTeacherReply(request,{speech=false,id=''}={}){
 if(data?.user.role!=='teacher'||eduTeacherReplyBusy)return;const uid=data.user.id,pending={uid,send:false,parts:[]};eduTeacherReplyPending=pending;
 let fresh;try{fresh=await api('state');}catch(e){if(eduTeacherReplyPending===pending)eduTeacherReplyPending=null;throw e;}if(data?.user.id!==uid||eduTeacherReplyPending!==pending)return;eduTeacherReplyPending=null;accept(fresh);
 const options=id?(data.help||[]).filter(h=>h.id===id&&h.status!=='answered'):eduTeacherReplyCandidates(request);
 if(!options.length){const message='Não encontrei uma dúvida pendente para esse aluno. Confira o nome em Pedidos de ajuda. Nenhuma resposta foi enviada.';workspaceMessage=message;render();notify(message);return;}
 const draft={uid,id:options.length===1?options[0].id:'',options,body:[request.body,...pending.parts].filter(Boolean).join(' ')};eduOpenTeacherReply(draft);
 if(draft.id&&draft.body&&(!speech||request.send||pending.send))await sendEduTeacherReply();
 else notify(draft.id?'Confira a resposta e diga “enviar”.':'Há mais de uma dúvida. Escolha ou diga o número antes de enviar.');
}
async function sendEduTeacherReply(){
 const draft=eduTeacherReply;if(!draft||eduTeacherReplyBusy||data?.user.id!==draft.uid)return;
 const field=document.getElementById('help-response-body'),choice=document.getElementById('help-reply-choice');
 const id=choice?.value||draft.id,body=(field?.value??draft.body).trim();draft.body=body;
 if(!id||!draft.options.some(h=>h.id===id)){notify('Escolha qual dúvida deseja responder. Nenhuma resposta foi enviada.');return;}
 if(!body){notify('Diga ou escreva a resposta antes de enviar.');field?.focus();return;}
 if(body.length>4000){notify('Use uma resposta de até 4.000 caracteres.');return;}
 eduTeacherReplyBusy=true;const submit=document.querySelector('#modal-form [type="submit"]');if(submit)submit.disabled=true;
 try{const result=await api('help-response',{id,status:'answered',response:body});if(data?.user.id!==draft.uid)return;accept(result);endDictation();eduTeacherReply=null;closeModal();
 const student=draft.options.find(h=>h.id===id)?.student_name||'estudante';workspaceMessage=`Resposta enviada para ${student}. O aluno já pode consultá-la em Pedidos de ajuda.`;workspaceSources=[];render();notify('Resposta enviada ao aluno.');await resumeEduTeacherVoice();
 }catch(e){if(data?.user.id===draft.uid){notify('Não consegui confirmar o envio: '+e.message+'. Sua resposta continua no campo para tentar novamente.');if(submit)submit.disabled=false;}}
 finally{eduTeacherReplyBusy=false;}
}
function receiveEduTeacherReplySpeech(text){
 const draft=eduTeacherReply;if(!draft||data?.user.id!==draft.uid)return false;
 const action=eduReplyCommandAction(text);if(action==='send'){sendEduTeacherReply();return true;}if(action==='cancel'){cancelEduTeacherReply();return true;}
 const choice=document.getElementById('help-reply-choice'),n=eduReplyWords(text).replace(/^(?:opcao|numero|a|o) /,'');const numbers={um:1,uma:1,primeiro:1,primeira:1,dois:2,duas:2,segundo:2,segunda:2,tres:3,terceiro:3,terceira:3,quatro:4,cinco:5};
 if(choice&&!choice.value&&(/^[1-9]\d*$/.test(n)||numbers[n])){const index=Number(n)||numbers[n],item=draft.options[index-1];if(item){choice.value=item.id;draft.id=item.id;notify('Dúvida de '+item.student_name+' selecionada. Agora dite a resposta ou diga enviar.');}else notify('Escolha um dos números apresentados.');return true;}
 const field=document.getElementById('help-response-body');if(!field)return false;
 const suffix=/[,\s]+(?:e )?(?:enviar|envie|pode enviar)[.!?]*$/i;const send=suffix.test(text),correction=/^(?:corrigir|corrija|alterar|altere|mudar|mude)(?: a)? resposta(?: para)?[: ,]+/i;const replying=/^(?:responder|responda|responde|fale|fala|diga)\s+(?:que|dizendo|com)/i.test(text),replacing=correction.test(text)||replying,content=(replying&&typeof eduCommunicationReplyBody==='function'?eduCommunicationReplyBody(text).body:String(text).replace(correction,'').replace(suffix,'')).trim();field.value=(replacing?content:[field.value.trim(),content].filter(Boolean).join(' ')).slice(0,4000);draft.body=field.value;field.dispatchEvent(new Event('input',{bubbles:true}));if(send)sendEduTeacherReply();else notify('Resposta ditada. Você pode dizer “corrigir resposta para…”, ou dizer “enviar”.');return true;
}
function cancelEduTeacherReply(){if(eduTeacherReplyBusy)return;eduTeacherReply=null;eduTeacherReplyPending=null;endDictation();closeModal();notify('Resposta cancelada. Nada foi enviado.');resumeEduTeacherVoice().catch(e=>notify(e.message));}
function handleEduTeacherReply(text,{speech=false}={}){
 if(data?.user.role!=='teacher')return false;
 if(eduTeacherReplyPending){const action=eduReplyCommandAction(text);if(action){if(action==='send')eduTeacherReplyPending.send=true;else cancelEduTeacherReply();return true;}if(speech&&!eduTeacherReplyIntent(text)){const suffix=/[,\s]+(?:e )?(?:enviar|envie|pode enviar)[.!?]*$/i;if(suffix.test(text))eduTeacherReplyPending.send=true;eduTeacherReplyPending.parts.push(String(text).replace(suffix,'').trim());return true;}}
 if(eduTeacherReply&&data.user.id!==eduTeacherReply.uid)eduTeacherReply=null;
 if(eduTeacherReply){const action=eduReplyCommandAction(text);if(action){if(action==='send')sendEduTeacherReply();else cancelEduTeacherReply();return true;}}
 const intent=eduTeacherReplyIntent(text);if(!intent)return false;beginEduTeacherReply(intent,{speech}).catch(e=>notify(e.message));return true;
}
async function resumeEduTeacherVoice(){const resume=eduTeacherVoiceResume;eduTeacherVoiceResume=null;if(!resume||data?.user.id!==resume.uid||selected!==resume.lessonId)return;if(data.lessons.some(l=>l.id===resume.lessonId&&l.status==='live'))await startEduLive();}
document.addEventListener('click',event=>{const b=event.target.closest('[data-action]');if(!b)return;const action=b.dataset.action;
 if(action==='respond-help'){event.preventDefault();event.stopImmediatePropagation();beginEduTeacherReply({target:'',body:''},{id:b.dataset.id}).catch(e=>notify(e.message));return;}
 if(action==='close-modal'&&eduTeacherReply){event.preventDefault();event.stopImmediatePropagation();cancelEduTeacherReply();return;}
 if(['quick-dictate','dictate'].includes(action)&&data?.user.role==='teacher'&&typeof eduLiveCapture!=='undefined'&&eduLiveCapture){event.preventDefault();event.stopImmediatePropagation();const resume={uid:data.user.id,lessonId:eduLiveCapture.lessonId};(async()=>{if(!await stopEduLive())return;if(data?.user.id!==resume.uid)return;eduTeacherVoiceResume=resume;notify('Transcrição pausada para sua fala particular não ser publicada na aula. Ela será retomada após enviar ou cancelar a resposta.');startDirectDictation(b.dataset.target,b);})().catch(e=>notify(e.message));}
},true);
document.addEventListener('submit',event=>{if(!event.target.querySelector?.('#help-response-body'))return;event.preventDefault();event.stopImmediatePropagation();sendEduTeacherReply();},true);
document.addEventListener('change',event=>{if(event.target.id==='help-reply-choice'&&eduTeacherReply)eduTeacherReply.id=event.target.value;});
document.addEventListener('input',event=>{if(event.target.id==='help-response-body'&&eduTeacherReply)eduTeacherReply.body=event.target.value;});
document.addEventListener('cancel',event=>{if(event.target.id==='modal'&&eduTeacherReply){event.preventDefault();cancelEduTeacherReply();}},true);
