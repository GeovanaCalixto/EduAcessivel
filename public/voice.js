'use strict';
let voiceRequest=0;
function preferredVoice(voices){
 let selected='';try{selected=localStorage.getItem('edu-voice')||'';}catch{}
 const explicit=voices.find(v=>v.voiceURI===selected);if(explicit)return explicit;
 const portuguese=voices.filter(v=>/^pt(?:-|_)/i.test(v.lang));
 const score=v=>{
  let s=/^pt[-_]BR$/i.test(v.lang)?30:0;
  // O navegador não informa gênero: nomes conhecidos são apenas uma preferência, não uma garantia.
  if(/francisca|thalita|vit[oó]ria|luciana|maria|raquel|fernanda|helo[ií]sa|female|feminina/i.test(v.name))s+=100;
  if(/natural|neural|online/i.test(v.name))s+=35;
  if(/antonio|ant[oô]nio|daniel|ricardo|duarte|male\b/i.test(v.name)&&!/female/i.test(v.name))s-=80;
  return s;
 };
 return portuguese.sort((a,b)=>score(b)-score(a))[0]||null;
}
async function speakNatural(text,{interrupt=true,onEnd=()=>{}}={}){text=typeof eduPlainSpeech==='function'?eduPlainSpeech(text):text;if(typeof eduLiveCapture!=='undefined'&&eduLiveCapture){notify('Pause a transcrição antes de ouvir o Edu, para que a voz do aplicativo não seja transcrita como fala do professor.');return;}
 const engine=window.speechSynthesis;
 if(!engine){notify('Leitura em áudio indisponível neste navegador. O texto e seus recursos assistivos continuam disponíveis.');return;}
 const request=++voiceRequest;if(interrupt)engine.cancel();
 let voices=engine.getVoices();
 if(!voices.length){await new Promise(resolve=>{const done=()=>{engine.removeEventListener('voiceschanged',done);clearTimeout(timer);resolve();};const timer=setTimeout(done,700);engine.addEventListener('voiceschanged',done,{once:true});});voices=engine.getVoices();}
 if(request!==voiceRequest)return;
 const voice=preferredVoice(voices);const utterance=new SpeechSynthesisUtterance(text);utterance.lang='pt-BR';utterance.rate=.94;utterance.pitch=1;
 if(voice)utterance.voice=voice;
 const setTalking=active=>{document.querySelectorAll('.onboard-character').forEach(el=>el.classList.toggle('is-speaking',active));};
 utterance.onstart=()=>setTalking(true);utterance.onend=()=>{setTalking(false);onEnd();};
 utterance.onerror=e=>{setTalking(false);onEnd();if(!['canceled','interrupted'].includes(e.error))notify('A leitura não pôde ser concluída. O conteúdo continua disponível em texto.');};
 engine.speak(utterance);
}
function stopNaturalVoice(){if(typeof eduLiveAudio!=='undefined')eduLiveAudio=null;voiceRequest++;window.speechSynthesis?.cancel();document.querySelectorAll('.onboard-character').forEach(el=>el.classList.remove('is-speaking'));}
document.addEventListener('click',e=>{
 const control=e.target.closest('[data-action]');if(!control)return;
 if(control.dataset.action==='voice-settings'){
  const voices=(window.speechSynthesis?.getVoices()||[]).filter(v=>/^pt(?:-|_)/i.test(v.lang));let chosen='';try{chosen=localStorage.getItem('edu-voice')||'';}catch{}
  openModal('Voz e áudio',`<p>Priorizamos uma voz feminina em português e opções naturais disponíveis neste dispositivo. Você também pode escolher a voz que prefere.</p><label class="field"><span class="label">Voz de leitura</span><select id="voice-choice"><option value="">Escolher automaticamente</option>${voices.map(v=>`<option value="${esc(v.voiceURI)}" ${chosen===v.voiceURI?'selected':''}>${esc(v.name)} · ${esc(v.lang)}</option>`).join('')}</select></label><div class="row">${button('Ouvir exemplo','voice-preview','','primary')}${button('Parar áudio','stop-reading','','ghost')}</div><p class="notice section-head">A qualidade depende das vozes instaladas ou oferecidas pelo navegador. Uma voz neural padronizada para todos os dispositivos ainda depende de integração com um serviço de voz.</p>`);
 }
 if(control.dataset.action==='voice-preview')speak('Olá! Que bom ter você aqui. No EduAcessível, o seu jeito de aprender vem primeiro. Vamos encontrar juntos os apoios que funcionam para você?');
});
document.addEventListener('change',e=>{if(e.target.id==='voice-choice'){try{localStorage.setItem('edu-voice',e.target.value);}catch{}stopNaturalVoice();notify('Preferência de voz salva neste dispositivo.');}});
