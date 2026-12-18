'use strict';
let livePollBusy=false,lastLiveKey='',pendingLiveRender=false;
setInterval(async()=>{try{if(livePollBusy||!data||document.hidden||document.querySelector('#modal')?.open||workspaceBusy||classDraft||eduTaskDraft)return;
 livePollBusy=true;const next=await api('state');if(!data||next.user.id!==data.user.id)return;const key=(next.liveContext||[]).find(c=>c.lesson_id===selected)?.id||'';const changed=JSON.stringify([next.help,next.lessons,next.liveContext,next.files,next.schedule,next.attendance,next.messages])!==JSON.stringify([data.help,data.lessons,data.liveContext,data.files,data.schedule,data.attendance,data.messages]);
 const focused=document.activeElement,focusId=focused?.id;const typing=focused&&((['INPUT','TEXTAREA'].includes(focused.tagName)&&focused.value)||focused.tagName==='SELECT');
 if(changed){accept(next);pendingLiveRender=true;}
 if(!typing&&pendingLiveRender){pendingLiveRender=false;render();if(focusId==='workspace-chat')document.querySelector('#workspace-chat')?.focus();}
 if(!typing&&key&&key!==lastLiveKey){lastLiveKey=key;document.querySelector('#announcer').textContent='O professor publicou um novo ponto da aula.';if(workspaceFollowLive&&page==='lesson')askEdu('Explique o ponto mais recente publicado pelo professor, com um exemplo.');}
 }catch{}finally{livePollBusy=false;}},5000);
