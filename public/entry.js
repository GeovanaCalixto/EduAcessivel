'use strict';
// Orientação estruturada: não utiliza IA nem recebe o valor da senha.
function entryPanel({guided,authMode,step}){
 const audioSupported='speechSynthesis' in window;
 const voiceSupported=!!(window.SpeechRecognition||window.webkitSpeechRecognition);
 const sensitive=guided && step===(authMode==='register'?3:1);
 return `<section class="entry-assistant" aria-labelledby="entry-title"><div class="row"><span class="icon" aria-hidden="true">✦</span><div><h3 id="entry-title">Como você prefere interagir?</h3><p>Texto, áudio e seus recursos assistivos podem ser combinados.</p></div></div><div class="row"><button type="button" class="btn small" data-action="entry-read">Ouvir orientação</button><button type="button" class="btn small" data-action="stop-reading">Parar áudio</button><button type="button" class="btn small" data-action="entry-voice">Usar voz nos campos</button></div><p class="entry-hint">${sensitive?'A etapa atual é de senha. Use o campo seguro ou seu gerenciador; a senha não é ditada nem lida pelo assistente.':'Você pode digitar, navegar por teclado ou ditar nome e e-mail. Sempre revise o texto antes de continuar.'}</p><p class="entry-support">Leitura em áudio: ${audioSupported?'disponível no navegador':'indisponível neste navegador'}. Ditado: ${voiceSupported?'depende da permissão e do serviço de fala do navegador':'indisponível neste navegador'}. Nenhum áudio ou microfone inicia automaticamente.</p></section>`;
}
function entryReview(){
 if(authMode==='login')return `<p class="muted">Conta: ${esc(draft.email)}</p>`;
 return `<p class="muted">Revise: ${esc(draft.name)} · ${esc(draft.email)} · ${draft.role==='teacher'?'Professor(a)':'Estudante'}</p>`;
}
function entryInstruction(){
 const intro='';
 if(welcomeStage==='welcome')return eduIntroduction+' Você pode escrever criar conta ou já tenho conta, escolher uma das opções ou usar os controles de texto, áudio e voz. O microfone só inicia quando você pede.';
 if(!guided)return intro+(authMode==='register'?'Para criar uma conta, informe como quer ser chamado, e-mail, senha e seu perfil. Se preferir, escolha o cadastro guiado, com uma etapa por vez.':'Para entrar, informe seu e-mail e sua senha. O acesso guiado apresenta uma etapa por vez.')+' Sua senha é preenchida em um campo seguro e não será lida. Você pode abrir Acessibilidade para combinar seus apoios.';
 const registration=['Informe como gostaria de ser chamado. Você pode digitar ou usar voz.','Informe seu e-mail e revise a escrita. Você pode corrigir antes de continuar.','Escolha seu perfil: estudante ou professor. Use as setas do teclado se preferir.','Crie a senha no campo seguro. Ela deve ter pelo menos dez caracteres. Você pode colar ou usar seu gerenciador de senhas. O assistente não recebe nem lê a senha.'];
 const login=['Informe o e-mail da sua conta. Você pode digitar ou usar voz e revisar antes de continuar.','Informe sua senha no campo seguro. Você pode colar ou usar seu gerenciador. O assistente não recebe nem lê sua senha.'];
 return intro+`Etapa ${step+1}. `+(authMode==='register'?registration:login)[step]+' Use Continuar ou Voltar para navegar. Você pode alternar para o formulário sem perder nome e e-mail.';
}
document.addEventListener('click',e=>{
 const b=e.target.closest('[data-action]');if(!b)return;
 if(b.dataset.action==='entry-read'){e.preventDefault();speak(entryInstruction());}
 if(b.dataset.action==='entry-voice'){
  e.preventDefault();
  const candidates=Array.from(document.querySelectorAll('#auth-form input[name="name"], #auth-form input[name="email"]'));
  if(!candidates.length){notify('Nesta etapa, use o campo seguro de senha ou escolha seu perfil pelo teclado. O ditado não recebe senhas.');return;}
  for(const field of candidates)field.id='entry-'+field.name;
  openModal('Qual campo você quer preencher?',`<p>Somente nome e e-mail podem ser ditados. Revise a escrita antes de continuar.</p><div class="row">${candidates.map(field=>button(field.name==='name'?'Ditar meu nome':'Ditar meu e-mail','entry-voice-field',`data-field="${field.name}"`,'soft')).join('')}</div>`);
 }
 if(b.dataset.action==='entry-voice-field'){
  const name=b.dataset.field;if(!['name','email'].includes(name))return;
  closeModal();dictate('entry-'+name);
 }
});
