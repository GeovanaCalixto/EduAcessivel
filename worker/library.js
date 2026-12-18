  const pdfStatusMessage=status=>({ready:'PDF com texto disponível para o Edu.',partial:'Há páginas sem texto selecionável neste PDF. Imagens ou digitalizações dessas páginas não foram lidas.',empty:'Não encontrei texto selecionável. Se for digitalizado ou imagem, precisa de OCR.',encrypted:'PDF protegido por senha. Envie uma cópia desbloqueada para permitir a leitura.',limit:'PDF além do limite de leitura (200 páginas ou 500 mil caracteres). Divida o arquivo.',failed:'Não consegui extrair o texto deste PDF. O arquivo continua disponível para download.',unavailable:'Leitura do PDF ainda indisponível neste ambiente.',pending:'PDF aguardando preparação da leitura.'}[status]||'PDF aguardando preparação da leitura.');
  async function savePdfText(documentId,bytes,supplement=''){
    const extra=field(String(supplement),'Complemento textual',100000,0);
    const result=typeof env.READ_PDF==='function'?await env.READ_PDF(bytes):{text:'',status:'unavailable',pages:0};
    await run('INSERT INTO document_texts VALUES(?,?,?,?,?,?) ON CONFLICT(document_id) DO UPDATE SET extracted_text=excluded.extracted_text,supplement=excluded.supplement,status=excluded.status,pages=excluded.pages,updated=excluded.updated',documentId,String(result.text||''),extra,result.status,Number(result.pages)||0,now());
    return {extracted_text:result.text||'',supplement:extra,status:result.status,pages:result.pages||0};
  }
  async function preparePdfText(file,force=false){
    const current=await get('SELECT * FROM document_texts WHERE document_id=?',file.id);
    if(current&&!force&&current.status!=='pending'&&!(current.status==='unavailable'&&typeof env.READ_PDF==='function'))return current;
    const object=await env.BUCKET.get(file.content);if(!object)return current||{extracted_text:'',supplement:'',status:'failed',pages:0};
    return savePdfText(file.id,new Uint8Array(await object.arrayBuffer()),current?.supplement||'');
  }
  async function librarySources(user,classId,{lessonId='',documentId=''}={}){
    await classAccess(user,classId);if(lessonId){const lesson=await lessonAccess(user,lessonId);if(lesson.class_id!==classId)fail('A aula deve pertencer à turma escolhida.');}
    const lessons=await all('SELECT id,status FROM lessons WHERE class_id=?',classId),scheduled=await all('SELECT lesson_id FROM class_schedule WHERE class_id=?',classId),allowed=new Set(lessons.filter(l=>user.role==='teacher'||l.status!=='planned'||scheduled.some(e=>e.lesson_id===l.id)).map(l=>l.id));
    const visible=item=>(!item.lesson_id||allowed.has(item.lesson_id))&&(!lessonId||!item.lesson_id||item.lesson_id===lessonId);
    const texts=(await all('SELECT * FROM materials WHERE class_id=?',classId)).filter(m=>visible(m)&&(user.role==='teacher'||m.authorized===1));
    const files=(await all('SELECT * FROM documents WHERE class_id=?',classId)).filter(f=>visible(f)&&(!documentId||f.id===documentId));
    if(documentId&&!files.length)fail('Material não disponível nesta turma.',404);
    const sources=documentId?[]:texts.map(m=>({id:m.id,title:m.title,content:m.content,kind:'text'})),warnings=[];
    let prepared=0;
    for(const file of files){let index=await get('SELECT * FROM document_texts WHERE document_id=?',file.id);if(!index||index.status==='pending'||index.status==='unavailable'&&typeof env.READ_PDF==='function'){if(prepared++<2)index=await preparePdfText(file);}
      const status=index?.status||'pending';if(status!=='ready')warnings.push({id:file.id,title:file.title,status,message:pdfStatusMessage(status)});
      if(index?.extracted_text)sources.push({id:file.id,title:file.title+' (PDF)',content:index.extracted_text,kind:'pdf'});
      if(index?.supplement)sources.push({id:file.id,title:file.title+' — complemento textual',content:index.supplement,kind:'supplement'});
    }
    if(!documentId){for(const lesson of lessons.filter(l=>allowed.has(l.id)&&(!lessonId||l.id===lessonId))){const segments=await all("SELECT * FROM live_context WHERE lesson_id=? AND id NOT LIKE 'session:%' AND id NOT LIKE 'draft:%' ORDER BY created",lesson.id);for(const c of segments)sources.push({id:c.id,title:'Transcrição da aula - fala do professor',content:c.content,kind:'transcript'});}}
    return {sources,warnings,files:files.map(f=>({id:f.id,title:f.title,filename:f.filename})),texts:documentId?[]:texts.map(m=>({id:m.id,title:m.title}))};
  }
  function rankLibrarySources(sources,question,ignore=''){
    const normalize=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
    const stop=new Set(('aula aulas turma turmas material materiais conteudo conteudos algum alguma existe existem quais quanto quantos qual sobre nessa nesta tenho temos tem para uma como pode voce quero gostaria consultar biblioteca encontre encontrar explicar explique resumo resumir resuma segundo base '+normalize(ignore)).split(/\W+/));
    const words=[...new Set((normalize(question).match(/[a-z0-9]{3,}/g)||[]).filter(w=>!stop.has(w)))];
    const chunks=[];
    for(const source of sources){let page=null;const parts=source.content.split(/\[Página (\d+)\]\s*/);
      const sections=parts.length>1?Array.from({length:(parts.length-1)/2},(_,i)=>({page:Number(parts[1+i*2]),content:parts[2+i*2]})):[{page:null,content:source.content}];
      for(const section of sections)for(let start=0;start<section.content.length;start+=1200){const content=section.content.slice(start,start+1600),haystack=normalize(content+' '+source.title),score=words.reduce((sum,w)=>sum+(haystack.includes(w)?3:w.length>=6&&haystack.includes(w.slice(0,5))?1:0),0);if(!words.length||score)chunks.push({...source,content,page:section.page,score});}
    }
    return {words,chunks:chunks.sort((a,b)=>b.score-a.score).slice(0,6)};
  }
  async function answerClassLibrary(user,body){
    const classId=field(body.classId,'Turma',100),group=await classAccess(user,classId),question=field(body.question,'Pergunta',2000);
    const library=await librarySources(user,classId,{lessonId:body.lessonId||'',documentId:body.documentId||''}),ranked=rankLibrarySources(library.sources,question,group.title),citations=ranked.chunks.map(s=>({id:s.id,title:s.title+(s.page?' — página '+s.page:''),source:s.title,page:s.page,text:s.content.slice(0,650)}));
    const warnings=library.warnings.map(w=>`- ${w.title}: ${w.message}`).join('\n');
    let message;
    if(!ranked.words.length){message=`## Biblioteca — ${group.title}\n\n${library.texts.length} texto(s) e ${library.files.length} PDF(s) vinculados e disponíveis para sua conta.\n\n`+[...library.texts,...library.files].map(s=>'- '+s.title).join('\n');}
    else if(!ranked.chunks.length)message=`Não encontrei trechos correspondentes nos conteúdos que consegui ler da turma "${group.title}".`;
    else message=`## Materiais encontrados — ${group.title}\n\n`+citations.map(s=>`### ${s.title}\n\n${s.text}`).join('\n\n');
    if(body.answer&&ranked.chunks.length&&localAI.enabled){try{const answer=await localAI.answer(question,ranked.chunks.map(s=>({...s,title:s.title+(s.page?' — página '+s.page:'')})),{history:[]});message=answer;if(warnings)message+='\n\nHá PDFs que não consegui ler; consulte os avisos abaixo.';return {message:message+(warnings?'\n\n## Avisos de leitura\n\n'+warnings:''),mode:'class-library',ai:true,validation:'teacher',classId,sources:citations,warnings:library.warnings};}catch{}}
    if(warnings)message+='\n\n## Avisos de leitura\n\n'+warnings+'\n\nNão posso concluir o que há nos PDFs que não consegui ler.';
    return {message,mode:'class-library',ai:false,validation:'teacher',classId,sources:citations,warnings:library.warnings};
  }
