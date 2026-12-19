'use strict';
let eduSmartCommunication=null;
function eduNameKey(value){let words=String(value||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9 ]/g,' ').trim().split(/\s+/).filter(Boolean),out=[],letters='';for(const word of words){if(/^[a-z]$/.test(word))letters+=word;else{if(letters){out.push(letters);letters='';}out.push(word);}}if(letters)out.push(letters);return out.join(' ');}
function eduNameDistance(a,b){let previous=Array.from({length:b.length+1},(_,i)=>i);for(let i=1;i<=a.length;i++){const row=[i];for(let j=1;j<=b.length;j++)row[j]=Math.min(row[j-1]+1,previous[j]+1,previous[j-1]+(a[i-1]===b[j-1]?0:1));previous=row;}return previous[b.length];}
function eduMatchCommunicationNames(target,options){
 const query=eduNameKey(target),tokens=query.split(' ').filter(Boolean);if(!query)return {tier:'context',options};
 if(tokens.length===1&&tokens[0].length===1)return {tier:'suggestion',options:options.filter(o=>eduNameKey(o.name).startsWith(query))};
 const exact=options.filter(o=>{const name=eduNameKey(o.name).split(' ');return tokens.every(t=>name.includes(t));});if(exact.length)return {tier:'exact',options:exact};
 const prefix=options.filter(o=>{const name=eduNameKey(o.name).split(' ');return tokens.every(t=>t.length>=2&&name.some(n=>n.startsWith(t)));});if(prefix.length)return {tier:'suggestion',options:prefix};
 const sorted=query.split(' ').sort().join(''),ranked=options.map(o=>{const name=eduNameKey(o.name).split(' ').sort().join('');return {o,score:1-eduNameDistance(sorted,name)/Math.max(sorted.length,name.length,1)};}).filter(o=>o.score>=.64).sort((a,b)=>b.score-a.score);return {tier:'suggestion',options:ranked.filter(r=>r.score>=ranked[0]?.score-.08).map(r=>r.o)};
}
function eduCommunicationIntent(text){
 const raw=String(text).trim().replace(/^(?:(?:edu|yala|ia)[,\s]+|por favor[,\s]+)+/i,'').replace(/^(?:(?:eu )?quero |(?:voc[eê] )?pode |poderia |gostaria de )/i,'');
 const read=/^(?:abrir|abra|abri|ler|leia|ver|mostrar|mostre)\s+(?:a )?mensagem(?:\s+novamente)?(?:\s+(?:(?:de|da|do)\s+)?([\s\S]+))?[.!?]*$/i.exec(raw);
 if(read)return {action:'read',scope:'mail',target:(read[1]||'').replace(/[.!?]+$/,'').trim(),body:'',send:false};
 if(!/^(?:responder|responda|responde)\b/i.test(raw))return null;
 const bodyOnly=/^(?:responder|responda|responde)\s+(?:que|dizendo(?: que)?|com (?:o texto|a resposta))\s+([\s\S]+)$/i.exec(raw);
 let intent=bodyOnly?{target:'',body:bodyOnly[1],send:false}:typeof eduTeacherReplyIntent==='function'?eduTeacherReplyIntent(raw):null;if(!intent)return null;
 const send=/(?:^|[,\s]+)(?:e )?(?:enviar|envie|pode enviar)[.!?]*$/i.test(intent.body||'');
 const target=String(intent.target||'').replace(/^(?:(?:a|o|da|do|de|para|ao|pro|pra|mensagem|duvida|pergunta|pedido|aluna|aluno|estudante)\s+)+/i,'').replace(/^(?:mensagem|duvida|pergunta|pedido)$/i,'');
 const address=raw.split(/\s+(?:com|que|dizendo|falando)\s+|:\s*/i)[0];
 return {action:'reply',scope:/\bmensagem\b/i.test(address)?'mail':/\b(?:duvida|dúvida|pergunta|pedido)\b/i.test(address)?'help':'',target,body:String(intent.body||'').replace(/[,\s]+(?:e )?(?:enviar|envie|pode enviar)[.!?]*$/i,'').trim(),send:intent.send||send};
}
function eduCommunicationOptions(request){
 const inbox=(data.messages||[]).filter(m=>m.recipient===data.user.id).map(m=>({kind:'mail',id:m.id,name:m.sender_name,body:m.body,classId:m.class_id,eventId:m.event_id||'',recipient:m.sender}));
 const help=data.user.role==='teacher'?(data.help||[]).filter(h=>h.status!=='answered').map(h=>({kind:'help',id:h.id,name:h.student_name,body:h.body,lessonId:h.lesson_id})):[];
 if(request.action==='read'||request.scope==='mail'||!request.scope&&page==='mailbox')return inbox;
 if(request.scope==='help'||page==='lesson'&&!request.scope)return help;
 return [...inbox,...help];
}
function eduSmartPrompt(message){workspaceMessage=message;workspaceSources=[];workspaceValidation='';render();document.getElementById('workspace-chat')?.focus();if(typeof eduSpeakIfEnabled==='function')eduSpeakIfEnabled();}
function eduCommunicationChoiceLabel(o,index){return `${index+1}. ${o.name} — ${o.kind==='mail'?'Mensagem':'Dúvida'}: ${String(o.body||'').slice(0,140)}`;}
function showEduCommunicationChoice(state){state.stage='choose';eduSmartPrompt('Qual conversa você quer usar? Diga o número ou o nome.\n\n'+state.options.map(eduCommunicationChoiceLabel).join('\n'));}
async function chooseEduCommunication(state,option,confirm=false){
 if(data?.user.id!==state.uid||eduSmartCommunication!==state)return;state.option=option;
 if(confirm){state.stage='confirm';eduSmartPrompt(`Você quis dizer ${option.name}?\n\n${option.kind==='mail'?'Mensagem':'Dúvida'}: ${option.body}\n\nDiga “sim” para continuar, “não” para escolher outra pessoa ou “cancelar”.`);return;}
 eduSmartCommunication=null;
 if(state.request.action==='read'){await openEduMessage(option.id);return;}
 if(option.kind==='help'){await beginEduTeacherReply({target:'',body:state.request.body,send:state.request.send},{id:option.id,speech:state.speech});return;}
 beginEduCommsTask('message','',{classId:option.classId,recipient:option.recipient,eventId:option.eventId,message:state.request.body});
 if(typeof eduTaskDraft!=='undefined'&&eduTaskDraft?.kind==='message'&&eduTaskStage()==='review'&&(!state.speech||state.request.send))await saveEduTask();
}
async function beginEduCommunication(request,{speech=false}={}){
 if(!data)return;if(typeof eduTaskDraft!=='undefined'&&eduTaskDraft||typeof classDraft!=='undefined'&&classDraft){notify('Conclua ou cancele a operação atual antes de escolher outra conversa.');return;}
 const state={uid:data.user.id,request,speech,stage:'loading',queued:[]};eduSmartCommunication=state;
 try{const fresh=await api('state');if(data?.user.id!==state.uid||eduSmartCommunication!==state)return;if(fresh.user?.id!==state.uid)throw Error('A conta ativa mudou. Abra novamente a conversa.');accept(fresh);
 const options=eduCommunicationOptions(request);state.all=options;
 if(!options.length){eduSmartCommunication=null;eduSmartPrompt('Não encontrei mensagens ou dúvidas disponíveis para essa ação na sua conta.');return;}
 let matched;if(request.action==='read'&&/^\d+$/.test(request.target)){matched={tier:'exact',options:options[Number(request.target)-1]?[options[Number(request.target)-1]]:[]};}
 else matched=eduMatchCommunicationNames(request.target,options);
 const opened=typeof mailboxMessageId!=='undefined'?options.find(o=>o.kind==='mail'&&o.id===mailboxMessageId):null;if(opened&&(!request.target||matched.tier==='exact'&&matched.options.some(o=>o.id===opened.id)))matched={tier:'context',options:[opened]};
 if(matched.options.length===1)await chooseEduCommunication(state,matched.options[0],matched.tier==='suggestion');
 else if(matched.options.length>1){state.options=matched.options;showEduCommunicationChoice(state);}
 else if(options.length===1&&eduNameKey(request.target).length>1)await chooseEduCommunication(state,options[0],true);
 else{state.options=options;showEduCommunicationChoice(state);}
 for(const queued of state.queued){if(data?.user.id!==state.uid)break;if(eduSmartCommunication)handleEduSmartCommunication(queued.text,queued);else if(typeof eduTaskDraft!=='undefined'&&eduTaskDraft?.kind==='message'){const content=eduCommunicationReplyBody(queued.text);if(/^(?:enviar|envie|confirmar|confirme)$/i.test(queued.text.trim())){if(eduTaskStage()==='review')await saveEduTask();}else if(eduTaskStage()==='message'){handleEduTaskMessage(content.body);if(content.send)await saveEduTask();}}else if(typeof receiveEduTeacherReplySpeech==='function'&&typeof eduTeacherReply!=='undefined'&&eduTeacherReply)receiveEduTeacherReplySpeech(queued.text);else if(typeof handleEduTeacherReply==='function')handleEduTeacherReply(queued.text,{speech:true});}
 }catch(e){if(eduSmartCommunication===state)eduSmartCommunication=null;notify('Não consegui abrir essa conversa: '+e.message);}
}
function eduCommunicationReplyBody(text){const suffix=/[,\s]+(?:e )?(?:enviar|envie|pode enviar)[.!?]*$/i;return {send:suffix.test(text),body:String(text).replace(/^(?:edu[,\s]+)?(?:responder|responda|responde|fale|fala|diga)(?:\s+que|\s+dizendo(?: que)?|\s+com (?:o texto|a resposta))\s+/i,'').replace(suffix,'').trim()};}
function receiveEduSmartMessageSpeech(text){
 if(typeof eduTaskDraft==='undefined'||eduTaskDraft?.kind!=='message'||eduTaskStage()!=='message')return false;
 const n=eduNameKey(text);if(/^(?:cancelar|cancele)$/.test(n)){cancelEduTask();if(typeof resumeEduTeacherVoice==='function')resumeEduTeacherVoice();return true;}
 const field=document.getElementById('workspace-chat'),send=/^(?:enviar|envie|pode enviar|confirmar|confirme)$/.test(n),content=eduCommunicationReplyBody(text);
 const prefix=/^(?:edu[,\s]+)?(?:responder|responda|responde|fale|fala|diga)\s+(?:que|dizendo|com)/i.test(text);
 if(send){const body=field?.value.trim()||'';if(!body){notify('Dite a resposta antes de enviar.');return true;}handleEduTaskMessage(body);if(eduTaskStage()==='review'){endDictation();saveEduTask();}return true;}
 if(prefix){handleEduTaskMessage(content.body);if(content.send){endDictation();saveEduTask();}return true;}
 if(field){field.value=[field.value.trim(),content.body].filter(Boolean).join(' ').slice(0,4000);if(content.send){const body=field.value;handleEduTaskMessage(body);endDictation();saveEduTask();}}return true;
}
function handleEduSmartCommunication(text,{speech=false}={}){
 if(!data)return false;const state=eduSmartCommunication,n=eduNameKey(text);
 if(state&&state.uid!==data.user.id){eduSmartCommunication=null;return false;}
 if(state){if(/^(?:cancelar|cancele)$/.test(n)){eduSmartCommunication=null;eduSmartPrompt('Operação cancelada. Nenhuma resposta foi enviada.');return true;}if(state.stage==='loading'){state.queued.push({text,speech});return true;}
 if(state.stage==='confirm'&&/^(?:sim|isso|correto|confirmo|pode continuar)$/.test(n)){chooseEduCommunication(state,state.option).catch(e=>notify(e.message));return true;}
 if(state.stage==='confirm'&&/^(?:nao|outra pessoa)$/.test(n)){state.options=state.all;showEduCommunicationChoice(state);return true;}
 const ordinals={um:1,uma:1,primeiro:1,primeira:1,dois:2,duas:2,segundo:2,segunda:2,tres:3,terceiro:3,terceira:3};const index=/^\d+$/.test(n)?Number(n):ordinals[n];if(index&&state.stage==='choose'){const option=state.options[index-1];if(option)chooseEduCommunication(state,option).catch(e=>notify(e.message));else notify('Escolha um dos números apresentados.');return true;}
 const match=eduMatchCommunicationNames(text,state.all);if(match.options.length===1)chooseEduCommunication(state,match.options[0],true).catch(e=>notify(e.message));else{state.options=match.options.length?match.options:state.all;showEduCommunicationChoice(state);}return true;
 }
 const composing=typeof eduTaskDraft!=='undefined'&&eduTaskDraft?.kind==='message'&&eduTaskStage()==='message';
 if(composing){if(speech)return receiveEduSmartMessageSpeech(text);const content=eduCommunicationReplyBody(text),request=eduCommunicationIntent(text);if(request?.action==='reply'&&!request.target){handleEduTaskMessage(content.body);saveEduTask();return true;}handleEduTaskMessage(text);return true;}
 if(typeof eduTeacherReplyPending!=='undefined'&&eduTeacherReplyPending)return false;
 const request=eduCommunicationIntent(text);if(!request)return false;
 // An active private help reply owns its own body and send/cancel commands.
 if(typeof eduTeacherReply!=='undefined'&&eduTeacherReply)return false;
 beginEduCommunication(request,{speech});return true;
}
