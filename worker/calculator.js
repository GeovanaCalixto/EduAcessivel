
function calculate(message){
 let text=message.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/quanto (?:e|da|vale)|calcule|calcular|resultado de|por favor/g,'').replace(/mais/g,'+').replace(/menos/g,'-').replace(/(?:vezes|multiplicado por)/g,'*').replace(/dividido por/g,'/').replace(/[=?]/g,'').replace(/,/g,'.').trim();
 if(!/^[\d\s.+*/()\-]+$/.test(text)||text.length>150||!/[+*/-]/.test(text))return null;
 const tokens=text.match(/\d+(?:\.\d+)?|[()+*/-]/g);if(!tokens||tokens.join('')!==text.replace(/\s/g,''))return null;
 let pos=0;const atom=()=>{const t=tokens[pos++];if(t==='-')return -atom();if(t==='+')return atom();if(t==='('){const v=sum();if(tokens[pos++]!==')')throw new Error();return v;}if(!/^\d/.test(t||''))throw new Error();return Number(t);};
 const product=()=>{let v=atom();while(tokens[pos]==='*'||tokens[pos]==='/'){const op=tokens[pos++],r=atom();if(op==='/'&&r===0)throw new Error();v=op==='*'?v*r:v/r;}return v;};
 const sum=()=>{let v=product();while(tokens[pos]==='+'||tokens[pos]==='-'){const op=tokens[pos++],r=product();v=op==='+'?v+r:v-r;}return v;};
 try{const value=sum();if(pos!==tokens.length||!Number.isFinite(value)||Math.abs(value)>1e15)return null;const result=Number(value.toPrecision(12));return {expression:text.replace(/\s/g,''),result,message:`${text.replace(/\s/g,'')} = ${String(result).replace('.',',')}.`};}catch{return null;}
}

