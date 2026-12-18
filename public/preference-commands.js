'use strict';
function eduCommandText(text){return String(text).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().replace(/^(?:edu[, ]+|por favor[, ]+)+/,'').replace(/[, ]*por favor[.!?]*$/,'').replace(/[.!?]+$/,'').replace(/\s+/g,' ');}
function eduPreferenceIntent(text){
 let n=eduCommandText(text);if(/^(?:como|o que|por que|porque|explique|qual|quando|nao)\b/.test(n))return null;
 n=n.replace(/^(?:eu quero|quero que voce|voce pode|quero|pode|poderia|gostaria de) /,'');
 const off=/^(?:desativ|deslig|remov|tir|ocult|escond|parar)/.test(n);
 const original=n;
 n=n.replace(/^(?:ativar|ative|ativa|habilitar|habilite|adicionar|adicione|usar|use|ligar|ligue|aumentar|aumente|mostrar|mostre|exibir|exiba|desativar|desative|desativa|desligar|desligue|remover|remova|tirar|tire|ocultar|oculte|esconder|esconda|parar) /,'').replace(/^(?:o |a |os |as )/,'');
 const pref=(key,label)=>({preferences:{[key]:!off},message:label+(off?' desativado.':' ativado.')});
 if(/^(?:controles(?: (?:e|de) areas de toque)? maiores|areas de toque maiores|controles(?: (?:e|de) areas de toque)? ampliados|areas de toque ampliadas|botoes maiores|toque maior)$/.test(n))return pref('large','Controles e áreas de toque maiores');
 if(/^(?:organizacao(?: visual)?(?: mais)? simplificada|modo simplificado|visual simplificado|texto simples|linguagem simples|leitura simplificada)$/.test(n))return pref('simple','Organização visual simplificada');
 if(/^(?:reduzir movimentos|reduzir animacoes|movimentos? reduzidos?|menos animacoes)$/.test(n)||/^(?:reduzir|reduza|reduz) (?:os |as )?(?:movimentos|animacoes)$/.test(original))return pref('reduced','Movimento reduzido');
 if(/^(?:ler (?:os )?resultados(?: de busca)? em voz alta|leitura (?:dos? )?resultados(?: de busca)?(?: em voz alta)?|leitura automatica(?: das respostas)?|ouvir (?:as )?respostas automaticamente)$/.test(n))return pref('audio','Leitura automática de respostas e resultados');
 if(/^(?:conquistas(?: individuais)?|minhas conquistas)$/.test(n))return pref('rewards','Exibição de conquistas');
 if(/^(?:camaleao|mascote|edu|representacao visual(?: do edu)?)$/.test(n))return {preferences:{mascot:off?'hidden':'growing'},message:off?'Representação visual do Edu ocultada.':'Representação visual do Edu ativada.'};
 const stage=/^(?:(?:mudar|mude|alterar|altere|definir|defina|escolher|escolha|usar|use) (?:o )?)?(?:estilo (?:do )?(?:camaleao|edu)|(?:camaleao|mascote|edu)) (?:para |de |na fase )?(crianca|infantil|adolescente|jovem|adulto)$/.exec(original);
 if(stage)return {preferences:{mascot:'growing',mascotStage:{crianca:'child',infantil:'child',adolescente:'teen',jovem:'young',adulto:'adult'}[stage[1]]},message:'Estilo do Edu atualizado para '+stage[1]+'.'};
 return null;
}
