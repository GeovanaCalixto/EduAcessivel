'use strict';
let eduHelpDraft=null,eduHelpSending=false,eduHelpOwner='',eduHelpSeen=new Set();
let eduLiveAudio=null,eduBrailleFollow=false;
function eduPlainSpeech(value){return String(value||'').replace(/```[\s\S]*?```/g,m=>m.replace(/```[^\n]*\n?|```/g,''))
 .replace(/!\[([^\]]*)\]\([^)]*\)/g,'$1').replace(/\[([^\]]+)\]\([^)]*\)/g,'$1')
 .replace(/^[ \t]*#{1,6}[ \t]*/gm,'').replace(/^[ \t]*[-*_]{3,}[ \t]*$/gm,'').replace(/^[ \t]*[-*+][ \t]+/gm,'')
 .replace(/\*\*|__|`/g,'').replace(/\*([^*\n]+)\*/g,'$1').replace(/\|/g,', ').replace(/<[^>]*>/g,'').trim();}
function eduCallName(){try{return localStorage.getItem('edu-call-name-'+data.user.id)||data.user.name.split(/\s+/)[0];}catch{return data?.user?.name?.split(/\s+/)[0]||'';}}
function eduHelpIntent(text){
 const raw=String(text).trim().replace(/^(?:edu[,\s]+|por favor[,\s]+)+/i,'');
 const direct=/^(?:(?:voc[eê] )?(?:pode|poderia)|quero)?\s*(?:mandar|mande|enviar|envie|encaminhar|encaminhe)\s+(?:ao|pro|para o|à|para a)\s+professor(?:a)?\s*[:,.?]*\s*(?:perguntando(?: se)?|a seguinte pergunta[: ]*|a pergunta[: ]*)?\s*([\s\S]*)$/i.exec(raw);
 if(direct)return {body:direct[1].replace(/[,\s]+(?:e )?(?:enviar|envie)[.!?]*$/i,'').trim().slice(0,2000)};
 const match=/^(?:(?:voce|você)\s+)?(?:(?:pode|poderia|quero|gostaria de|preciso)\s+)?(?:mandar|mande|enviar|envie|encaminhar|encaminhe|pedir|pedir ajuda|solicitar)\s+(?:(?:uma?|minha|esta|essa)\s+)?(?:d[uú]vida|pergunta|ajuda)(?:\s+(?:ao|pro|para o|à|para a)\s+professor(?:a)?)?(?:\s+por favor)?\s*[:?.!,;-]*\s*([\s\S]*)$/i.exec(raw);
 if(!match)return null;
 return {body:match[1].replace(/[,\s]+(?:e )?(?:enviar|envie)[.!?]*$/i,'').trim().slice(0,2000)};
}
function eduActiveHelpLesson(){return data?.lessons?.find(l=>l.id===selected&&l.status==='live')||((data?.lessons||[]).filter(l=>l.status==='live').length===1?(data.lessons||[]).find(l=>l.status==='live'):null);}
function openEduHelp(body='',lessonId=''){
 const lesson=lessonId?data.lessons.find(l=>l.id===lessonId&&l.status==='live'):eduActiveHelpLesson();
 if(data?.user.role!=='student'||!lesson){notify('Abra a aula em andamento da turma para enviar sua dúvida ao professor.');return;}
 eduHelpDraft={uid:data.user.id,lessonId:lesson.id};
 formModal('Sua dúvida para o professor','help',`<input type="hidden" name="lessonId" value="${esc(lesson.id)}">`+textarea('Sua dúvida','body','id="help-body" maxlength="2000" placeholder="Escreva ou dite sua dúvida."')+button('Ditar dúvida','dictate','data-target="help-body"','ghost')+'<p>Você pode ditar sua dúvida e dizer “enviar”. Só confirmaremos o envio depois de o professor poder recebê-la.</p>','Enviar dúvida');
 const field=document.getElementById('help-body');if(field){field.value=body;field.focus();}
 if(typeof activeDictation!=='undefined'&&activeDictation)activeDictation.target='help-body';
}
function receiveEduHelpSpeech(text){
 const draft=eduHelpDraft;if(!draft||data?.user.role!=='student'||data.user.id!==draft.uid)return false;
 const field=document.getElementById('help-body');if(!field)return false;
 const n=eduCommandText(text),action=/^(?:enviar|envie|pode enviar|enviar (?:a )?(?:duvida|pergunta)|enviar (?:pro|para o|ao) professor)$/.test(n);
 if(/^(?:cancelar|cancele|cancelar pergunta|cancelar duvida)$/.test(n)){eduHelpDraft=null;endDictation();closeModal();notify('Pedido cancelado. Nada foi enviado.');return true;}
 if(action){sendEduHelp(draft.lessonId,field.value.trim());return true;}
 const request=eduHelpIntent(text);if(request){if(request.body)field.value=request.body;sendEduHelp(draft.lessonId,field.value.trim());return true;}
 const suffix=/[,\s]+(?:e )?(?:enviar|envie|pode enviar)[.!?]*$/i,send=suffix.test(text),correction=/^(?:corrigir|corrija|alterar|altere|mudar|mude)(?: a| minha)? (?:duvida|dúvida|pergunta)(?: para)?[: ,]+/i;
 const replacing=correction.test(text),content=String(text).replace(correction,'').replace(suffix,'').trim();field.value=(replacing?content:[field.value.trim(),content].filter(Boolean).join(' ')).slice(0,2000);field.dispatchEvent(new Event('input',{bubbles:true}));if(send)sendEduHelp(draft.lessonId,field.value.trim());else notify('Pergunta ditada. Você pode corrigir ou dizer “enviar”.');return true;
}
async function sendEduHelp(lessonId,body){
 if(eduHelpSending)return;eduHelpSending=true;const uid=data.user.id;
 try{const result=await api('help',{lessonId,body:body||'Gostaria de ajuda com a aula.'});if(data?.user.id!==uid)return;accept(result);eduHelpDraft=null;endDictation();closeModal();
 const confirmed=`${eduCallName()}, sua dúvida foi enviada ao professor. Você pode continuar conversando comigo enquanto aguarda.`;
 page='lesson';selected=lessonId;workspaceStudyMode=false;workspaceMessage=confirmed;workspaceSources=[];render();notify('Dúvida enviada ao professor.');
 if(body){await askEdu(body,{announce:false});if(data?.user.id!==uid||page!=='lesson'||selected!==lessonId)return;workspaceMessage+='\n\n'+confirmed;render();if(typeof eduSpeakIfEnabled==='function')eduSpeakIfEnabled();}
 else if(typeof eduSpeakIfEnabled==='function')eduSpeakIfEnabled();
 }catch(e){if(data?.user.id===uid){openEduHelp(body,lessonId);notify('Não consegui enviar sua dúvida: '+e.message+'. Ela continua aqui para você tentar novamente.');}}
 finally{eduHelpSending=false;}
}
function paintEduHelp(){
 if(!data)return;if(eduHelpOwner!==data.user.id){eduHelpOwner=data.user.id;eduHelpSeen=new Set();}
 const unanswered=(data.help||[]).filter(h=>h.status!=='answered'),pending=unanswered.filter(h=>h.status==='sent');
 const panel=document.getElementById('live-help-inbox');
 if(panel&&data.user.role==='teacher'){const rows=unanswered.filter(h=>h.lesson_id===selected),markup=rows.length?rows.map(helpItem).join(''):'<p>Nenhuma dúvida pendente nesta aula.</p>';if(panel.innerHTML!==markup)panel.innerHTML=markup;}
 let alert=document.getElementById('edu-help-alert');
 if(data.user.role==='teacher'&&pending.length){if(!alert){alert=document.createElement('div');alert.id='edu-help-alert';alert.className='notice';alert.setAttribute('role','status');document.querySelector('.conversation-header')?.after(alert);}if(alert){alert.innerHTML=`<button class="btn ghost" data-action="go-help">${pending.length} pedido(s) de ajuda pendente(s)</button>`;}}
 else alert?.remove();
 const fresh=pending.filter(h=>!eduHelpSeen.has(h.id));for(const h of data.help||[])eduHelpSeen.add(h.id);
 if(fresh.length&&data.user.role==='teacher'){const announcer=document.getElementById('announcer');if(announcer)announcer.textContent=`${fresh.length} novo(s) pedido(s) de ajuda. Abra Pedidos de ajuda ou veja o painel da aula.`;}
}
function stopEduLiveAudio(){eduLiveAudio=null;stopNaturalVoice();}
function startEduLiveAudio(){
 if(page!=='lesson'||!selected){notify('Abra uma aula para ouvir a fala do professor.');return;}
 if(data.user.role==='teacher'){notify('A leitura em áudio deve ser usada no dispositivo do aluno, para não entrar no microfone do professor.');return;}
 if(!window.speechSynthesis){notify('Este navegador não oferece leitura por voz. A transcrição continua disponível em texto e no leitor de tela.');return;}
 const rows=eduLiveFeedLesson===selected?eduLiveFeed?.segments||[]:(data.liveContext||[]).filter(c=>c.lesson_id===selected);
 stopNaturalVoice();eduLiveAudio={uid:data.user.id,lessonId:selected,seen:new Set(rows.map(c=>c.id)),queue:[],busy:false};
 workspaceMessage='Vou ler os novos trechos do professor conforme forem reconhecidos. A transcrição continua em texto. Diga “parar de ouvir o professor” para encerrar.';
 render();pollEduLive();notify('Leitura da fala do professor ativada. Aguardando novos trechos.');
}
function queueEduLiveAudio(feed){
 const a=eduLiveAudio;if(!a)return;if(data?.user.id!==a.uid||selected!==a.lessonId||page!=='lesson'){stopEduLiveAudio();return;}
 for(const row of feed.segments||[])if(!a.seen.has(row.id)){a.seen.add(row.id);a.queue.push(row.content);}
 if(a.queue.length>12){a.queue=a.queue.slice(-12);notify('A fala está mais rápida que a leitura. Os trechos anteriores continuam na transcrição.');}
 const drain=()=>{if(eduLiveAudio!==a||a.busy||!a.queue.length||workspaceBusy||window.speechSynthesis?.speaking)return;a.busy=true;speakNatural(a.queue.shift(),{interrupt:false,onEnd:()=>{a.busy=false;drain();}});};drain();
}
function handleEduLiveAccess(text,{speech=false}={}){
 if(typeof handleEduSmartCommunication==='function'&&handleEduSmartCommunication(text,{speech}))return true;
 if(typeof eduClassManageCommand==='function'&&eduClassManageCommand(text))return true;
 if(typeof handleEduTeacherReply==='function'&&handleEduTeacherReply(text,{speech}))return true;
 if(eduHelpDraft&&data?.user.id===eduHelpDraft.uid&&document.getElementById('help-body')&&/^(?:enviar|envie|pode enviar)[.!?]*$/i.test(text.trim()))return receiveEduHelpSpeech(text);
 if(!data)return false;const n=eduCommandText(text).replace(/[.!?]+$/,'').trim();
 const name=/^(?:edu[,\s]+)?(?:pode me chamar de|me chame de|quero ser chamad[oa] de)\s+(.{1,40})[.!?]*$/i.exec(text.trim());
 if(name){const chosen=name[1].replace(/[.!?]+$/,'').trim();try{localStorage.setItem('edu-call-name-'+data.user.id,chosen);}catch{}workspaceMessage=`Combinado, ${chosen}! Vou usar esse nome neste dispositivo.`;render();return true;}
 if(/^(?:quero |pode |gostaria de )?(?:conectar|usar|ativar)(?: meu| minha| o| a)? (?:display |linha )?braille$/.test(n)){eduBrailleFollow=true;workspaceMessage='Ativei o acompanhamento textual acessível da transcrição. Conecte sua linha Braille pelas configurações do dispositivo ou do leitor de tela; o navegador não permite que eu faça esse pareamento por você. No painel “Fala do professor”, os novos trechos serão anunciados ao seu recurso assistivo. A compatibilidade depende do leitor e do dispositivo.';render();return true;}
 if(/^(?:parar|pare|parar de|nao quero mais) (?:de )?(?:ouvir|ler)(?: a)? (?:transcricao|fala|o professor)/.test(n)){stopEduLiveAudio();notify('Leitura da fala do professor encerrada.');return true;}
 if(/^(?:quero |pode |gostaria de )?(?:ouvir|escutar|ler)(?: a| o)? (?:transcricao(?: do professor)?|fala do professor|professor)(?: ao vivo| em tempo real)?$/.test(n)){startEduLiveAudio();return true;}
 if(page==='lesson'&&/^(?:quero )?ouvir(?: a resposta(?: do edu)?)?$/.test(n)){if(workspaceMessage){stopEduLiveAudio();speak(workspaceMessage);}else startEduLiveAudio();return true;}
 const help=eduHelpIntent(text);if(help&&data.user.role==='student'){const lesson=eduActiveHelpLesson();if(!lesson){openEduHelp();return true;}if(help.body)sendEduHelp(lesson.id,help.body);else openEduHelp('',lesson.id);return true;}
 return false;
}
document.addEventListener('click',event=>{const b=event.target.closest('[data-action]');if(!b)return;if(b.dataset.action==='request-help'){event.preventDefault();event.stopImmediatePropagation();openEduHelp('',b.dataset.id);}if(b.dataset.action==='live-listen'){event.preventDefault();startEduLiveAudio();}if(b.dataset.action==='live-listen-stop'){event.preventDefault();stopEduLiveAudio();}},true);
document.addEventListener('submit',event=>{const field=event.target.querySelector?.('#help-body');if(!field)return;event.preventDefault();event.stopImmediatePropagation();const lesson=event.target.querySelector('[name="lessonId"]')?.value;if(lesson)sendEduHelp(lesson,field.value.trim());},true);
