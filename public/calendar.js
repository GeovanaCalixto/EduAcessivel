'use strict';
const EDU_TIMEZONE='America/Sao_Paulo';
let calendarDay='',calendarMonth='';
function eduLocalDay(value=new Date()){const p=Object.fromEntries(new Intl.DateTimeFormat('sv-SE',{timeZone:EDU_TIMEZONE,year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date(value)).map(x=>[x.type,x.value]));return `${p.year}-${p.month}-${p.day}`;}
function eduDayLabel(day){return new Intl.DateTimeFormat('pt-BR',{timeZone:'UTC',dateStyle:'full'}).format(new Date(day+'T12:00:00Z'));}
function eduTime(value){return new Intl.DateTimeFormat('pt-BR',{timeZone:EDU_TIMEZONE,hour:'2-digit',minute:'2-digit'}).format(new Date(value));}
function eduParseDay(text,today=eduLocalDay()){
 const n=eduCommandText(text);if(/\bhoje\b/.test(n))return today;if(/\bamanha\b/.test(n)){const d=new Date(today+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+1);return d.toISOString().slice(0,10);}
 let m=/\b(\d{4})-(\d{2})-(\d{2})\b/.exec(n);let day=m?m[0]:'';
 if(!day){m=/\b(\d{1,2})[\/](\d{1,2})(?:[\/](\d{4}))?\b/.exec(n);if(m)day=`${m[3]||today.slice(0,4)}-${m[2].padStart(2,'0')}-${m[1].padStart(2,'0')}`;}
 if(!day)return '';const d=new Date(day+'T12:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===day?day:'';
}
function eduParseTime(text){if(typeof eduSpokenTime==='function')return eduSpokenTime(text);const n=eduCommandText(text),m=/(?:\bas\s+|\bhorario\s+)?\b(\d{1,2})(?::(\d{2})|h(?:\s*(\d{2}))?\b)/.exec(n)||/\b(?:as|para|pra)\s+(\d{1,2})(?:\s+horas)?\b/.exec(n)||/\b(\d{1,2})\s+horas\b/.exec(n);if(!m)return '';const h=Number(m[1]),minute=Number(m[2]||m[3]||0);return h<24&&minute<60?String(h).padStart(2,'0')+':'+String(minute).padStart(2,'0'):'';}
function eduSpeakIfEnabled(){const element=document.querySelector('.edu-response'),text=element?.innerText||element?.textContent,live=document.querySelector('#announcer');if(live&&text)live.textContent=text;if(prefs.audio&&text){if(typeof endDictation==='function')endDictation();speak(text);}}
function calendarSummary(day){const events=(data.schedule||[]).filter(e=>eduLocalDay(e.starts_at)===day);return `## ${eduDayLabel(day)}\n\n`+(events.length?events.map(e=>`- ${eduTime(e.starts_at)} às ${eduTime(e.ends_at)} — ${e.title}. Turma: ${e.class_title}. Professor: ${e.teacher_name}. ${typeof eduAttendanceText==='function'?eduAttendanceText(e):''}`).join('\n'):'Nenhuma aula agendada para este dia.');}
async function showEduCalendar(text=''){
 const uid=data?.user.id;if(!uid)return;const result=await api('state');if(data?.user.id!==uid)return;accept(result);
 calendarDay=eduParseDay(text)||(text?eduLocalDay():calendarDay)||eduLocalDay();calendarMonth=calendarDay.slice(0,7);page='calendar';workspaceMessage=calendarSummary(calendarDay);workspaceSources=[];workspaceValidation='';closeModal();render();eduSpeakIfEnabled();
}
function calendarView(){
 const today=eduLocalDay();if(!calendarDay)calendarDay=today;if(!calendarMonth)calendarMonth=calendarDay.slice(0,7);
 const [y,m]=calendarMonth.split('-').map(Number),start=new Date(Date.UTC(y,m-1,1)),days=new Date(Date.UTC(y,m,0)).getUTCDate(),offset=(start.getUTCDay()+6)%7;
 const monthLabel=new Intl.DateTimeFormat('pt-BR',{timeZone:'UTC',month:'long',year:'numeric'}).format(start),events=data.schedule||[],selected=events.filter(e=>eduLocalDay(e.starts_at)===calendarDay);
 const cells=Array.from({length:Math.ceil((offset+days)/7)*7},(_,i)=>{const day=i-offset+1;if(day<1||day>days)return '<td></td>';const key=`${calendarMonth}-${String(day).padStart(2,'0')}`,n=events.filter(e=>eduLocalDay(e.starts_at)===key).length;return `<td><button type="button" class="calendar-day" data-action="calendar-day" data-day="${key}" aria-pressed="${key===calendarDay}" ${key===today?'aria-current="date"':''} aria-label="${esc(eduDayLabel(key))}, ${n} aula(s)">${day}${n?`<span>${n} aula(s)</span>`:''}</button></td>`;});
 return `${head('Calendário de aulas','Horários de São Paulo. As aulas aparecem para os alunos vinculados à turma.')}<div class="row">${data.user.role==='teacher'?button('Agendar aula','calendar-new','','primary'):''}${button('Atualizar calendário','calendar-refresh','','ghost')}${button('Hoje','calendar-today','','ghost')}</div><div class="row between section-head">${button('Mês anterior','calendar-prev','','ghost')}<h2 id="calendar-month">${esc(monthLabel)}</h2>${button('Próximo mês','calendar-next','','ghost')}</div><div class="calendar-scroll"><table class="calendar-table"><caption class="sr-only">${esc(monthLabel)}</caption><thead><tr>${['Segunda','Terça','Quarta','Quinta','Sexta','Sábado','Domingo'].map(d=>`<th scope="col"><abbr title="${d}">${d.slice(0,3)}</abbr></th>`).join('')}</tr></thead><tbody>${Array.from({length:cells.length/7},(_,i)=>'<tr>'+cells.slice(i*7,i*7+7).join('')+'</tr>').join('')}</tbody></table></div><section aria-labelledby="calendar-day-heading" class="section-head"><h2 id="calendar-day-heading">${esc(eduDayLabel(calendarDay))}</h2>${selected.map(e=>`<article class="card section-head"><h3>${esc(e.title)}</h3><p><strong>${eduTime(e.starts_at)} – ${eduTime(e.ends_at)}</strong> · ${esc(e.class_title)}</p><p>Professor: ${esc(e.teacher_name)}</p>${button('Entrar na aula','schedule-enter',`data-id="${esc(e.id)}"`,'primary')}${typeof eduCalendarAttendance==='function'?eduCalendarAttendance(e):''}${data.user.role==='teacher'?`<div class="row">${button('Alterar horário','calendar-edit',`data-id="${esc(e.id)}"`,'ghost')}${button('Cancelar agendamento','calendar-remove',`data-id="${esc(e.id)}"`,'ghost')}</div>`:''}</article>`).join('')||'<p>Nenhuma aula agendada neste dia.</p>'}</section>`;
}
document.addEventListener('click',event=>{const b=event.target.closest('[data-action]');if(!b||b.disabled)return;const a=b.dataset.action;
 if(a==='calendar-new')beginEduTask('schedule','');
 if(a==='workspace-open'&&b.dataset.destination==='calendar'||a==='go-calendar')showEduCalendar().catch(e=>notify(e.message));
 if(a==='calendar-refresh'||a==='calendar-today')showEduCalendar(a==='calendar-today'?'hoje':'').catch(e=>notify(e.message));
 if(a==='calendar-day'){calendarDay=b.dataset.day;workspaceMessage=calendarSummary(calendarDay);render();eduSpeakIfEnabled();}
 if(a==='calendar-next'||a==='calendar-prev'){const [y,m]=(calendarMonth||eduLocalDay().slice(0,7)).split('-').map(Number),d=new Date(Date.UTC(y,m-1+(a==='calendar-next'?1:-1),1));calendarMonth=d.toISOString().slice(0,7);calendarDay=calendarMonth+'-01';workspaceMessage=calendarSummary(calendarDay);render();}
 if(a==='calendar-edit'||a==='calendar-remove'){const e=(data.schedule||[]).find(x=>x.id===b.dataset.id);if(e)beginEduTask(a==='calendar-edit'?'schedule':'schedule-delete','',e);}
});

