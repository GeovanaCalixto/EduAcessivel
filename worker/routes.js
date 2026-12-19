  const id = () => crypto.randomUUID();
  const now = () => new Date().toISOString();
  const fail = (message, status = 400) => { throw Object.assign(new Error(message), { status }); };
  const field = (v, name, max = 200, min = 1) => {
    if (typeof v !== 'string' || v.trim().length < min || v.trim().length > max) fail(`${name}: informe entre ${min} e ${max} caracteres.`);
    return v.trim();
  };
  function scheduleInstant(day,time){
    if(!/^\d{4}-\d{2}-\d{2}$/.test(day)||!/^\d{2}:\d{2}$/.test(time))fail('Informe uma data e um horário válidos.');
    const parts=[...day.split('-'),...time.split(':')].map(Number),[y,m,d,h,minute]=parts;
    if(y<2000||y>2100||h>23||minute>59)fail('Data ou horário inválido.');
    const wanted=Date.UTC(y,m-1,d,h,minute),fmt=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
    let instant=wanted;
    for(let i=0;i<3;i++){const p=Object.fromEntries(fmt.formatToParts(new Date(instant)).map(x=>[x.type,x.value]));instant+=wanted-Date.UTC(+p.year,+p.month-1,+p.day,+p.hour,+p.minute);}
    const p=Object.fromEntries(fmt.formatToParts(new Date(instant)).map(x=>[x.type,x.value]));
    if(`${p.year}-${p.month}-${p.day}`!==day||`${p.hour}:${p.minute}`!==time)fail('Data ou horário inválido.');
    return new Date(instant).toISOString();
  }
  const record = async (user, kind) => (await run('INSERT INTO events VALUES(?,?,?,?)', id(), user.id, kind, now()));
  const publicUser = u => ({ id: u.id, name: u.name, email: u.email, role: u.role, prefs: JSON.parse(u.prefs) });
  const safeHistory=history=>Array.isArray(history)?history.slice(-6).filter(m=>m&&['user','assistant'].includes(m.role)&&typeof m.content==='string').map(m=>({role:m.role,content:m.content.slice(0,1500)})):[];
  async function storageUsed(user){const a=(await get('SELECT coalesce(sum(d.bytes),0) AS n FROM documents d JOIN classes c ON c.id=d.class_id WHERE c.owner=?',user.id)).n;const b=(await get('SELECT coalesce(sum(length(cast(m.content AS BLOB))),0) AS n FROM materials m JOIN classes c ON c.id=m.class_id WHERE c.owner=?',user.id)).n;const c=(await get('SELECT coalesce(sum(length(cast(content AS BLOB))),0) AS n FROM personal_materials WHERE user_id=?',user.id)).n;const d=(await get('SELECT coalesce(sum(bytes),0) AS n FROM personal_documents WHERE user_id=?',user.id)).n;return a+b+c+d;}
  async function storageCheck(user,extra){if(user.role==='teacher'&&(await storageUsed(user))+extra>1024**3)fail('O limite de 1 GB de materiais desta versão foi atingido.',409);}
  async function classAccess(user, classId, write = false) {
    const c = (await get('SELECT * FROM classes WHERE id=?', classId));
    if (!c || (write ? c.owner !== user.id : c.owner !== user.id && !(await get('SELECT 1 FROM enrollments WHERE class_id=? AND student=?', classId, user.id)))) fail('Você não tem acesso a esta turma.', 403);
    return c;
  }
  async function lessonAccess(user, lessonId, write = false) {
    const l = (await get('SELECT * FROM lessons WHERE id=?', lessonId));
    if (!l) fail('Aula não encontrada.', 404);
    (await classAccess(user, l.class_id, write));
    if (!write && user.role === 'student' && l.status === 'planned' && !await get('SELECT 1 FROM class_schedule WHERE lesson_id=?',l.id)) fail('Esta aula ainda não foi disponibilizada.', 403);
    return l;
  }
  async function state(user) {
    const classes = user.role === 'teacher'
      ? (await all('SELECT * FROM classes WHERE owner=?', user.id))
      : (await all('SELECT c.id,c.owner,c.title,c.subject FROM classes c JOIN enrollments e ON c.id=e.class_id WHERE e.student=?', user.id));
    const classIds = new Set(classes.map(c => c.id));
    const schedule=(await all('SELECT s.*,c.title AS class_title,c.subject,u.name AS teacher_name FROM class_schedule s JOIN classes c ON c.id=s.class_id JOIN users u ON u.id=c.owner ORDER BY s.starts_at')).filter(s=>classIds.has(s.class_id));
    const lessons = (await all('SELECT * FROM lessons')).filter(l => classIds.has(l.class_id) && (user.role === 'teacher' || l.status !== 'planned' || schedule.some(e=>e.lesson_id===l.id))).map(l => {
      const { answer, ...rest } = l; return user.role === 'teacher' ? l : rest;
    });
    const lessonIds = new Set(lessons.map(l => l.id));
    const materials = (await all('SELECT * FROM materials')).filter(m => classIds.has(m.class_id) && (!m.lesson_id || lessonIds.has(m.lesson_id)) && (user.role==='teacher'||m.authorized===1));
    const help = (await all('SELECT h.*,u.name AS student_name FROM help h JOIN users u ON h.student=u.id ORDER BY h.created DESC')).filter(h => lessonIds.has(h.lesson_id) && (user.role === 'teacher' || h.student === user.id));
    const submissions = (await all('SELECT s.*,u.name AS student_name FROM submissions s JOIN users u ON s.student=u.id')).filter(s => lessonIds.has(s.lesson_id) && (user.role === 'teacher' || s.student === user.id));
    const members = user.role === 'teacher' ? (await all('SELECT e.class_id,u.id,u.name FROM enrollments e JOIN users u ON u.id=e.student')).filter(e => classIds.has(e.class_id)) : [];
    const contacts=user.role==='teacher'?members.map(m=>({...m,role:'student'})):(await all('SELECT c.id AS class_id,u.id,u.name FROM classes c JOIN users u ON u.id=c.owner')).filter(c=>classIds.has(c.class_id)).map(c=>({...c,role:'teacher'}));
    const attendance=(await all('SELECT a.*,s.class_id FROM attendance a JOIN class_schedule s ON s.id=a.event_id')).filter(a=>classIds.has(a.class_id)&&(user.role==='teacher'||a.student===user.id));
    const messages=await all('SELECT m.*,c.title AS class_title,s.name AS sender_name,r.name AS recipient_name FROM messages m JOIN classes c ON c.id=m.class_id JOIN users s ON s.id=m.sender JOIN users r ON r.id=m.recipient WHERE m.sender=? OR m.recipient=? ORDER BY m.created DESC',user.id,user.id);
    const files=(await all('SELECT d.id,d.class_id,d.lesson_id,d.title,d.filename,d.bytes,d.created,t.status AS reading_status,t.pages,t.supplement FROM documents d LEFT JOIN document_texts t ON t.document_id=d.id')).filter(f=>classIds.has(f.class_id)&&(!f.lesson_id||lessonIds.has(f.lesson_id))).map(f=>({...f,reading_status:f.reading_status||'pending',reading_message:pdfStatusMessage(f.reading_status||'pending')}));
    const studyProfile=(await get('SELECT school_year,subject,age,stage FROM study_profiles WHERE user_id=?',user.id))||{school_year:'',subject:'',age:null,stage:'young'};
    const personalMaterials=(await all('SELECT id,title,content,created FROM personal_materials WHERE user_id=?',user.id)).map(m=>({...m,validation:'unvalidated'}));
    const personalFiles=(await all('SELECT d.id,d.title,d.filename,d.bytes,d.created,t.status AS reading_status,t.pages,t.supplement FROM personal_documents d LEFT JOIN document_texts t ON t.document_id=d.id WHERE d.user_id=?',user.id)).map(m=>({...m,validation:'unvalidated'}));
    const liveContext=(await all("SELECT * FROM live_context WHERE id NOT LIKE 'session:%' AND id NOT LIKE 'draft:%' ORDER BY created DESC")).filter(c=>lessonIds.has(c.lesson_id));
    const supportSummary=user.role==='teacher'?(await all('SELECT e.class_id,u.prefs FROM enrollments e JOIN users u ON u.id=e.student')).filter(e=>classIds.has(e.class_id)).reduce((acc,e)=>{const p=JSON.parse(e.prefs);for(const key of ['contrast','large','reduced','audio','simple'])if(p[key])acc[key]=(acc[key]||0)+1;return acc;},{}):{};
    return { version:'0.8.0-cloud',user: publicUser(user), classes, lessons, schedule, attendance, messages, contacts, materials, files, personalMaterials, personalFiles, studyProfile, liveContext, supportSummary, entitlements:{studentPays:false,classesMax:user.role==='teacher'?3:null,storageMax:user.role==='teacher'?1024**3:null,storageUsed:(await storageUsed(user)),assistantDailyLimit:20,assistantLimitStatus:'provisional',billingEnabled:false}, help, submissions, members, events: (await all('SELECT kind,created FROM events WHERE user_id=?', user.id)), capabilities: { ai: null, localAIConfigured: false, cloudAIConfigured: !!localAI.enabled, voice: 'browser-dependent', authentication: true, persistent: true } };
  }
  async function handle(req,res){
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'same-origin');
    res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'");
    const send = (status, data) => { res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' }); res.end(JSON.stringify(data)); };
    try {
      const url = new URL(req.url);
      if (!url.pathname.startsWith('/api/')) return serveAsset(req.request);
      // A sessão é identificada por cookie HttpOnly; mutações só aceitam JSON da mesma origem.
      if (req.method !== 'GET') {
        if (req.headers.origin && req.headers.origin !== new URL(req.url).origin) fail('Origem da solicitação recusada.', 403);
        if (!String(req.headers['content-type'] || '').startsWith('application/json')) fail('Envie dados JSON.', 415);
      }
      let raw = '';
      for await (const chunk of req) { raw += chunk; if (Buffer.byteLength(raw) > (['/api/pdf-upload','/api/personal-pdf'].includes(url.pathname)?8*1024*1024:250000)) fail('O conteúdo excede o limite desta versão.', 413); }
      let body = {}; try { body = raw ? JSON.parse(raw) : {}; } catch { fail('Dados inválidos.'); }
      if (!body || typeof body !== 'object' || Array.isArray(body)) fail('Envie um objeto JSON válido.');
      const token = /(?:^|;\s*)edu_session=([a-f0-9]+)/.exec(req.headers.cookie || '')?.[1];
      const user = token ? (await get('SELECT u.* FROM users u JOIN sessions s ON s.user_id=u.id WHERE s.token=? AND s.expires>?', await hashText(token), Date.now())) : null;
      const session = async uid => {
        const value = crypto.randomBytes(32).toString('hex');
        (await run('DELETE FROM sessions WHERE expires<?', Date.now()));
        (await run('INSERT INTO sessions VALUES(?,?,?)', await hashText(value), uid, Date.now() + 86400000));
        res.setHeader('Set-Cookie', `edu_session=${value}; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=86400`);
      };
      if (url.pathname === '/api/register' && req.method === 'POST') {
        const name = field(body.name, 'Nome', 80); const email = field(body.email, 'E-mail', 200).toLowerCase();
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail('Informe um e-mail válido.');
        const password = field(body.password, 'Senha', 128, 10);
        if (!['student', 'teacher'].includes(body.role)) fail('Selecione estudante ou professor.');
        if ((await get('SELECT id FROM users WHERE email=?', email))) fail('Não foi possível cadastrar este e-mail. Tente entrar na conta existente.');
        const uid = id(), salt = crypto.randomBytes(16).toString('hex');
        const hash = await passwordHash(password,salt);
        (await run('INSERT INTO users(id,name,email,password,role) VALUES(?,?,?,?,?)', uid, name, email, `${salt}:${hash}`, body.role));
        (await session(uid)); return send(201, (await state((await get('SELECT * FROM users WHERE id=?', uid)))));
      }
      if (url.pathname === '/api/login' && req.method === 'POST') {
        const email = field(body.email, 'E-mail', 200).toLowerCase(); const password = field(body.password, 'Senha', 128);
        const u = (await get('SELECT * FROM users WHERE email=?', email));
        const [salt, stored] = (u?.password || `${'0'.repeat(32)}:${'0'.repeat(128)}`).split(':');
        const hash = await passwordHash(password,salt);
        if (!u || !equalHash(stored,hash)) fail('E-mail ou senha incorretos.', 401);
        (await session(u.id)); return send(200, (await state(u)));
      }
      if (!user) fail('Entre na sua conta para continuar.', 401);
      if(req.method==='GET'&&url.pathname==='/api/live-feed'){
        const l=await lessonAccess(user,url.searchParams.get('lessonId'));
        const rows=await all('SELECT * FROM live_context WHERE lesson_id=? ORDER BY created,id',l.id),session=rows.find(r=>r.id==='session:'+l.id),draft=rows.find(r=>r.id==='draft:'+l.id);
        let meta={};try{meta=JSON.parse(session?.content||'{}');}catch{}
        return send(200,{lessonId:l.id,status:l.status,active:l.status==='live'&&meta.active&&Date.now()-Date.parse(session.created)<30000,draft:draft?.content||'',segments:rows.filter(r=>!r.id.startsWith('session:')&&!r.id.startsWith('draft:'))});
      }
      if(req.method==='POST'&&url.pathname==='/api/live-sync'){
        const l=await lessonAccess(user,body.lessonId,true);if(l.status!=='live')fail('A aula precisa estar em andamento.');
        const sid=field(body.sessionId,'Sessão',36);if(!/^[a-f0-9-]{36}$/.test(sid))fail('Sessão inválida.');
        if(!['start','update','stop'].includes(body.action))fail('Ação inválida.');
        const current=await get('SELECT * FROM live_context WHERE id=?','session:'+l.id);let meta={};try{meta=JSON.parse(current?.content||'{}');}catch{}
        if(body.action==='start'){if(meta.active&&meta.sessionId!==sid&&Date.now()-Date.parse(current.created)<30000)fail('Já existe uma transcrição ativa nesta aula. Pare no dispositivo que iniciou ou aguarde 30 segundos após a desconexão.',409);}
        else if(meta.sessionId!==sid||!meta.active)fail('Esta sessão de transcrição não está mais ativa.',409);
        const segments=body.segments||[];if(!Array.isArray(segments)||segments.length>20)fail('Trechos inválidos.');
        const statements=[];
        for(const segment of segments){if(typeof segment.id!=='string'||!segment.id.startsWith(sid+':')||!/^\d{8}$/.test(segment.id.slice(37)))fail('Identificador de trecho inválido.');statements.push(db.prepare('INSERT OR IGNORE INTO live_context VALUES(?,?,?,?)').bind(segment.id,l.id,field(segment.content,'Transcrição',6000),now()));}
        const draft=field(body.draft||'','Fala em transcrição',6000,0),updated=now();
        statements.push(db.prepare('INSERT INTO live_context VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET content=excluded.content,created=excluded.created').bind('session:'+l.id,l.id,JSON.stringify({sessionId:sid,active:body.action!=='stop'}),updated));
        statements.push(db.prepare('INSERT INTO live_context VALUES(?,?,?,?) ON CONFLICT(id) DO UPDATE SET content=excluded.content,created=excluded.created').bind('draft:'+l.id,l.id,body.action==='stop'?'':draft,updated));
        await db.batch(statements);return send(200,{ok:true,saved:segments.length});
      }
      if(req.method==='POST'&&url.pathname==='/api/lesson-edit'){
        const l=await lessonAccess(user,body.lessonId,true);
        await run('UPDATE lessons SET title=?,description=?,content=?,question=?,answer=? WHERE id=?',field(body.title,'Título',150),field(body.description||'','Descrição',1000,0),field(body.content||'','Conteúdo',50000,0),field(body.question||'','Atividade',2000,0),field(body.answer||'','Referência',4000,0),l.id);
        return send(200,await state(user));
      }
      if(req.method==='POST'&&url.pathname==='/api/lesson-delete'){
        const l=await lessonAccess(user,body.lessonId,true);if(body.confirmation!=='EXCLUIR')fail('Confirme a exclusão desta aula.');
        const operations=[['UPDATE messages SET event_id=NULL WHERE event_id IN (SELECT id FROM class_schedule WHERE lesson_id=?)',l.id],['DELETE FROM attendance WHERE event_id IN (SELECT id FROM class_schedule WHERE lesson_id=?)',l.id],['DELETE FROM class_schedule WHERE lesson_id=?',l.id],['UPDATE documents SET lesson_id=NULL WHERE lesson_id=?',l.id],['UPDATE materials SET lesson_id=NULL WHERE lesson_id=?',l.id],['DELETE FROM help WHERE lesson_id=?',l.id],['DELETE FROM submissions WHERE lesson_id=?',l.id],['DELETE FROM live_context WHERE lesson_id=?',l.id],['DELETE FROM lessons WHERE id=?',l.id]];
        await db.batch(operations.map(([sql,...args])=>db.prepare(sql).bind(...args)));return send(200,await state(user));
      }
      if(req.method==='POST'&&url.pathname==='/api/class-edit'){
        const c=await classAccess(user,body.id,true);await run('UPDATE classes SET title=?,subject=? WHERE id=?',field(body.title,'Nome da turma',100),field(body.subject,'Disciplina',100),c.id);return send(200,await state(user));
      }
      if(req.method==='POST'&&url.pathname==='/api/class-delete'){
        const c=await classAccess(user,body.id,true);if(body.confirmation!=='EXCLUIR')fail('Confirme a exclusão da turma.');
        const files=await all('SELECT content FROM documents WHERE class_id=?',c.id);for(const f of files)if(typeof f.content==='string'&&f.content.startsWith('pdf/'))await env.BUCKET.delete(f.content);
        const operations=[['DELETE FROM attendance WHERE event_id IN (SELECT id FROM class_schedule WHERE class_id=?)',c.id],['DELETE FROM messages WHERE class_id=?',c.id],['DELETE FROM class_schedule WHERE class_id=?',c.id],['DELETE FROM document_texts WHERE document_id IN (SELECT id FROM documents WHERE class_id=?)',c.id],['DELETE FROM documents WHERE class_id=?',c.id],['DELETE FROM materials WHERE class_id=?',c.id],['DELETE FROM help WHERE lesson_id IN (SELECT id FROM lessons WHERE class_id=?)',c.id],['DELETE FROM submissions WHERE lesson_id IN (SELECT id FROM lessons WHERE class_id=?)',c.id],['DELETE FROM live_context WHERE lesson_id IN (SELECT id FROM lessons WHERE class_id=?)',c.id],['DELETE FROM lessons WHERE class_id=?',c.id],['DELETE FROM enrollments WHERE class_id=?',c.id],['DELETE FROM creation_requests WHERE class_id=?',c.id],['DELETE FROM classes WHERE id=?',c.id]];
        await db.batch(operations.map(([sql,...args])=>db.prepare(sql).bind(...args)));return send(200,await state(user));
      }

      if(req.method==='GET'&&url.pathname==='/api/messages-feed'){
        const messages=await all('SELECT m.*,c.title AS class_title,s.name AS sender_name,r.name AS recipient_name FROM messages m JOIN classes c ON c.id=m.class_id JOIN users s ON s.id=m.sender JOIN users r ON r.id=m.recipient WHERE m.sender=? OR m.recipient=? ORDER BY m.created DESC,m.id DESC',user.id,user.id);
        const help=await all('SELECT h.*,u.name AS student_name FROM help h JOIN users u ON u.id=h.student JOIN lessons l ON l.id=h.lesson_id JOIN classes c ON c.id=l.class_id WHERE c.owner=? OR h.student=? ORDER BY h.created DESC,h.id DESC',user.id,user.id);
        const unread=messages.filter(m=>m.recipient===user.id&&!m.read_at);
        return send(200,{userId:user.id,messages,help,unread:unread.length,latestId:unread[0]?.id||''});
      }
      if(req.method==='GET'&&url.pathname==='/api/message-status'){const unread=(await get('SELECT count(*) AS n FROM messages WHERE recipient=? AND read_at IS NULL',user.id)).n;const latest=await get('SELECT id FROM messages WHERE recipient=? AND read_at IS NULL ORDER BY created DESC LIMIT 1',user.id);return send(200,{unread,latestId:latest?.id||''});}
      if (req.method === 'GET' && ['/api/ai-status','/api/local-ai-status'].includes(url.pathname)) return send(200, await localAI.status());
      if(req.method==='GET'&&url.pathname.startsWith('/api/personal-files/')){const f=(await get('SELECT * FROM personal_documents WHERE id=? AND user_id=?',url.pathname.split('/').pop(),user.id));if(!f)fail('Arquivo pessoal indisponível.',404);res.writeHead(200,{'Content-Type':'application/pdf','Content-Length':f.bytes,'Content-Disposition':`attachment; filename="material.pdf"; filename*=UTF-8''${encodeURIComponent(f.filename)}`,'Cache-Control':'no-store'});return res.end(Buffer.from(f.content));}
      if(req.method==='GET' && url.pathname.startsWith('/api/files/')){
        const file=(await get('SELECT * FROM documents WHERE id=?',url.pathname.split('/').pop()));if(!file)fail('Arquivo não encontrado.',404);(await classAccess(user,file.class_id));if(file.lesson_id)(await lessonAccess(user,file.lesson_id));
        res.writeHead(200,{'Content-Type':'application/pdf','Content-Length':file.bytes,'Content-Disposition':`attachment; filename="material.pdf"; filename*=UTF-8''${encodeURIComponent(file.filename)}`,'Cache-Control':'no-store'});return res.end(Buffer.from(file.content));
      }
      if (req.method === 'GET' && url.pathname === '/api/state') return send(200, (await state(user)));
      if (req.method !== 'POST') fail('Rota não encontrada.', 404);
      if(url.pathname==='/api/library-query')return send(200,await answerClassLibrary(user,body));
      if(url.pathname==='/api/library-index'){
        const file=await get('SELECT * FROM documents WHERE id=?',body.id);if(!file)fail('PDF não encontrado.',404);await classAccess(user,file.class_id,true);await preparePdfText(file,!!body.force);return send(200,await state(user));
      }
      if(url.pathname==='/api/library-edit'){
        const table=body.kind==='pdf'?'documents':body.kind==='text'?'materials':null;if(!table)fail('Tipo de material inválido.');
        const item=await get('SELECT * FROM '+table+' WHERE id=?',body.id);if(!item)fail('Material não encontrado.',404);await classAccess(user,item.class_id,true);
        const classId=field(body.classId,'Turma de destino',100);await classAccess(user,classId,true);
        if(body.lessonId){const lesson=await lessonAccess(user,body.lessonId,true);if(lesson.class_id!==classId)fail('Escolha uma aula da turma de destino.');}
        const title=field(body.title||item.title,'Título',150),statements=[db.prepare('UPDATE '+table+' SET class_id=?,lesson_id=?,title=? WHERE id=?').bind(classId,body.lessonId||null,title,item.id)];
        if(table==='documents'&&body.supplement!==undefined){const extra=field(String(body.supplement),'Complemento textual',100000,0);statements.push(db.prepare("INSERT INTO document_texts VALUES(?,'',?,'pending',0,?) ON CONFLICT(document_id) DO UPDATE SET supplement=excluded.supplement,updated=excluded.updated").bind(item.id,extra,now()));}
        await db.batch(statements);return send(200,await state(user));
      }
      if (url.pathname === '/api/delete-account') {
        if (body.confirmation !== 'EXCLUIR') fail('Confirme a exclusão definitiva da sua conta.');
        const password = field(body.password, 'Senha atual', 128);
        const [salt, stored] = user.password.split(':');
        if (!equalHash(stored, await passwordHash(password, salt))) fail('Senha atual incorreta. Sua conta não foi excluída.', 403);
        const personalFiles = await all('SELECT content FROM personal_documents WHERE user_id=?',user.id);
        const classFiles = await all('SELECT d.content FROM documents d JOIN classes c ON c.id=d.class_id WHERE c.owner=?',user.id);
        // Remove only this account's private objects. Failure leaves the account available to retry.
        for (const file of [...personalFiles,...classFiles]) if(typeof file.content==='string'&&file.content.startsWith('pdf/')) await env.BUCKET.delete(file.content);
        const ownedClasses='SELECT id FROM classes WHERE owner=?';
        const ownedLessons=`SELECT id FROM lessons WHERE class_id IN (${ownedClasses})`;
        const statements=[
          ['DELETE FROM document_texts WHERE document_id IN (SELECT id FROM personal_documents WHERE user_id=?) OR document_id IN (SELECT d.id FROM documents d JOIN classes c ON c.id=d.class_id WHERE c.owner=?)',user.id,user.id],
          ['DELETE FROM help WHERE student=? OR lesson_id IN ('+ownedLessons+')',user.id,user.id],
          ['DELETE FROM submissions WHERE student=? OR lesson_id IN ('+ownedLessons+')',user.id,user.id],
          ['DELETE FROM live_context WHERE lesson_id IN ('+ownedLessons+')',user.id],
          ['DELETE FROM materials WHERE class_id IN ('+ownedClasses+')',user.id],
          ['DELETE FROM documents WHERE class_id IN ('+ownedClasses+')',user.id],
          ['DELETE FROM enrollments WHERE student=? OR class_id IN ('+ownedClasses+')',user.id,user.id],
          ['DELETE FROM creation_requests WHERE owner=?',user.id],
          ['DELETE FROM messages WHERE sender=? OR recipient=? OR class_id IN ('+ownedClasses+')',user.id,user.id,user.id],
          ['DELETE FROM attendance WHERE student=? OR marked_by=? OR event_id IN (SELECT id FROM class_schedule WHERE class_id IN ('+ownedClasses+'))',user.id,user.id,user.id],
          ['DELETE FROM class_schedule WHERE class_id IN ('+ownedClasses+')',user.id],
          ['DELETE FROM lessons WHERE class_id IN ('+ownedClasses+')',user.id],
          ['DELETE FROM classes WHERE owner=?',user.id],
          ...['personal_documents','personal_materials','study_profiles','ai_usage','events','sessions'].map(table=>['DELETE FROM '+table+' WHERE user_id=?',user.id]),
          ['DELETE FROM users WHERE id=?',user.id]
        ];
        await db.batch(statements.map(([sql,...args])=>db.prepare(sql).bind(...args)));
        res.setHeader('Set-Cookie','edu_session=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0');
        return send(200,{ok:true});
      }
      if(req.method==='POST'&&url.pathname==='/api/schedule-open'){
        const event=await get('SELECT * FROM class_schedule WHERE id=?',field(body.id,'Agendamento',100));if(!event)fail('Aula agendada não encontrada.',404);await classAccess(user,event.class_id);
        if(!event.lesson_id){const matching=await all('SELECT id FROM lessons WHERE class_id=? AND title=?',event.class_id,event.title);const lessonId=matching.length===1?matching[0].id:'scheduled:'+event.id;await db.batch([db.prepare('INSERT OR IGNORE INTO lessons VALUES(?,?,?,?,?,?,?,?)').bind(lessonId,event.class_id,event.title,'','','planned','',''),db.prepare('UPDATE class_schedule SET lesson_id=? WHERE id=? AND lesson_id IS NULL').bind(lessonId,event.id)]);}
        return send(200,await state(user));
      }

      if(url.pathname==='/api/schedule-save'){
        if(user.role!=='teacher')fail('Somente professores podem agendar aulas.',403);
        const existing=body.id?await get('SELECT * FROM class_schedule WHERE id=?',body.id):null;
        if(body.id&&!existing)fail('Agendamento não encontrado.',404);
        if(existing)await classAccess(user,existing.class_id,true);
        const classId=field(body.classId||existing?.class_id,'Turma',100);await classAccess(user,classId,true);
        const requestedLesson=body.lessonId||existing?.lesson_id||'';if(requestedLesson){const lesson=await lessonAccess(user,requestedLesson,true);if(lesson.class_id!==classId)fail('A aula deve pertencer à turma escolhida.');}
        const start=scheduleInstant(field(body.date,'Data',10),field(body.time,'Horário',5)),duration=Number(body.duration??60);
        if(!Number.isInteger(duration)||duration<15||duration>480)fail('A duração deve ser de 15 a 480 minutos.');
        const end=new Date(Date.parse(start)+duration*60000).toISOString(),title=field(body.title,'Título',150);
        if(existing){const lessonId=requestedLesson||'scheduled:'+existing.id,statements=[];if(!requestedLesson)statements.push(db.prepare('INSERT OR IGNORE INTO lessons VALUES(?,?,?,?,?,?,?,?)').bind(lessonId,classId,title,field(body.description||'','Descrição',1000,0),'','planned','',''));statements.push(db.prepare('UPDATE class_schedule SET class_id=?,lesson_id=?,title=?,starts_at=?,ends_at=? WHERE id=?').bind(classId,lessonId,title,start,end,existing.id));await db.batch(statements);}
        else{
          const key=body.requestId?field(body.requestId,'Identificador',100):id(),previous=await get('SELECT * FROM class_schedule WHERE id=?',key);
          if(previous)await classAccess(user,previous.class_id,true);
          else{const lessonId=requestedLesson||'scheduled:'+key,statements=[];if(!requestedLesson)statements.push(db.prepare('INSERT OR IGNORE INTO lessons VALUES(?,?,?,?,?,?,?,?)').bind(lessonId,classId,title,field(body.description||'','Descrição',1000,0),'','planned','',''));statements.push(db.prepare('INSERT OR IGNORE INTO class_schedule VALUES(?,?,?,?,?,?,?)').bind(key,classId,lessonId,title,start,end,now()));await db.batch(statements);}
        }
        return send(200,await state(await get('SELECT * FROM users WHERE id=?',user.id)));
      }
      if(url.pathname==='/api/schedule-delete'){
        const event=await get('SELECT * FROM class_schedule WHERE id=?',body.id);if(!event)fail('Agendamento não encontrado.',404);
        await classAccess(user,event.class_id,true);if(body.confirmation!=='CANCELAR')fail('Confirme o cancelamento do agendamento.');
        await db.batch([db.prepare('DELETE FROM attendance WHERE event_id=?').bind(event.id),db.prepare('DELETE FROM class_schedule WHERE id=?').bind(event.id)]);return send(200,await state(await get('SELECT * FROM users WHERE id=?',user.id)));
      }
      if(url.pathname==='/api/attendance'){
        const event=await get('SELECT * FROM class_schedule WHERE id=?',body.eventId);if(!event)fail('Agendamento não encontrado.',404);await classAccess(user,event.class_id,true);
        if(!await get('SELECT 1 FROM enrollments WHERE class_id=? AND student=?',event.class_id,body.studentId))fail('O aluno precisa estar vinculado a esta turma.',403);
        if(!['present','absent','clear'].includes(body.status))fail('Escolha presente, falta ou remover registro.');
        if(body.status==='clear')await run('DELETE FROM attendance WHERE event_id=? AND student=?',event.id,body.studentId);
        else await run('INSERT INTO attendance VALUES(?,?,?,?,?) ON CONFLICT(event_id,student) DO UPDATE SET status=excluded.status,marked_by=excluded.marked_by,updated=excluded.updated',event.id,body.studentId,body.status,user.id,now());
        return send(200,await state(await get('SELECT * FROM users WHERE id=?',user.id)));
      }
      if(url.pathname==='/api/messages-send'){
        const classId=field(body.classId,'Turma',100),group=await classAccess(user,classId),recipient=field(body.recipient,'Destinatário',100);
        if(user.role==='student'){if(recipient!==group.owner)fail('Envie mensagens ao professor responsável pela sua turma.',403);}
        else if(!await get('SELECT 1 FROM enrollments WHERE class_id=? AND student=?',classId,recipient))fail('Escolha um aluno vinculado à turma.',403);
        if(body.eventId){const event=await get('SELECT class_id FROM class_schedule WHERE id=?',body.eventId);if(!event||event.class_id!==classId)fail('O agendamento deve pertencer à turma escolhida.');}
        const key=body.requestId?field(body.requestId,'Identificador',100):id(),previous=await get('SELECT sender FROM messages WHERE id=?',key);if(previous&&previous.sender!==user.id)fail('Solicitação inválida.',403);
        if(!previous)await run('INSERT INTO messages VALUES(?,?,?,?,?,?,?,NULL)',key,classId,body.eventId||null,user.id,recipient,field(body.message,'Mensagem',4000),now());
        return send(200,await state(await get('SELECT * FROM users WHERE id=?',user.id)));
      }
      if(url.pathname==='/api/messages-read'){
        const message=await get('SELECT * FROM messages WHERE id=?',body.id);if(!message)fail('Mensagem não encontrada.',404);if(message.recipient!==user.id)fail('Você não pode marcar esta mensagem como lida.',403);
        await run('UPDATE messages SET read_at=? WHERE id=? AND read_at IS NULL',now(),message.id);return send(200,await state(await get('SELECT * FROM users WHERE id=?',user.id)));
      }
      if (url.pathname === '/api/logout') {
        (await run('DELETE FROM sessions WHERE token=?', await hashText(token)));
        res.setHeader('Set-Cookie', 'edu_session=; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=0'); return send(200, { ok: true });
      }
      if(url.pathname==='/api/live-context'){
        const lesson=(await lessonAccess(user,body.lessonId,true));if(lesson.status!=='live')fail('Inicie a aula antes de publicar seu contexto ao vivo.');(await run('INSERT INTO live_context VALUES(?,?,?,?)',id(),lesson.id,field(body.content,'Ponto atual',6000),now()));
      } else if(url.pathname==='/api/chat'){
        if(body.classId)return send(200,await answerClassLibrary(user,{...body,answer:true}));
        const question=field(body.question,'Pergunta',2000),calculation=calculate(question);
        if(calculation)return send(200,{message:calculation.message,mode:'calculator',ai:false,validation:'calculation',sources:[]});
        const status=await localAI.status();
        if(!status.ready)return send(200,{message:status.message,mode:'unavailable',ai:false,validation:'unvalidated',status,sources:[]});
        const profile=(await get('SELECT * FROM study_profiles WHERE user_id=?',user.id))||{};
        const sources=(await all('SELECT title,content FROM personal_materials WHERE user_id=?',user.id));
        try{const answer=await localAI.chat(question,sources,{year:profile.school_year||'',subject:profile.subject||'',history:safeHistory(body.history)});(await record(user,'question'));return send(200,{message:answer,mode:'free-study',ai:true,validation:'unvalidated',status,sources:sources.map(s=>({title:s.title,validation:'unvalidated'}))});}catch{return send(200,{message:'O serviço de IA não concluiu a resposta. Ele pode estar temporariamente indisponível ou ter atingido a cota. Seus materiais continuam disponíveis.',mode:'unavailable',ai:false,validation:'unvalidated',sources:[]});}
      } else if(url.pathname==='/api/study-profile'){
        const schoolYear=String(body.schoolYear||'').trim().slice(0,100),subject=String(body.subject||'').trim().slice(0,100);
        const age=body.age===''||body.age==null?null:Number(body.age);if(age!==null&&(!Number.isInteger(age)||age<3||age>120))fail('Informe uma idade entre 3 e 120, ou deixe em branco.');
        const recommended=age===null?'young':age<13?'child':age<18?'teen':age<25?'young':'adult';
        const stage=['child','teen','young','adult'].includes(body.stage)?body.stage:recommended;
        (await run('INSERT INTO study_profiles VALUES(?,?,?,?,?) ON CONFLICT(user_id) DO UPDATE SET school_year=excluded.school_year,subject=excluded.subject,age=excluded.age,stage=excluded.stage',user.id,schoolYear,subject,age,stage));
      } else if(url.pathname==='/api/personal-pdf'){
        const supplement=field(body.supplement||'','Complemento textual',100000,0);
        if(typeof body.base64!=='string'||!/^[A-Za-z0-9+/]*={0,2}$/.test(body.base64))fail('Arquivo inválido.');const bytes=Buffer.from(body.base64,'base64');if(bytes.length>5*1024*1024)fail('O PDF deve ter até 5 MB.',413);if(bytes.subarray(0,5).toString()!=='%PDF-')fail('O arquivo deve ser um PDF.');(await storageCheck(user,bytes.length));const documentId=id();await run('INSERT INTO personal_documents VALUES(?,?,?,?,?,?,?)',documentId,user.id,field(body.title,'Título',150),field(body.filename,'Nome',200).replace(/[\r\n\\/]/g,'_'),bytes.length,bytes,now());await savePdfText(documentId,bytes,supplement);
      } else if(url.pathname==='/api/personal-materials'){
        const title=field(body.title,'Título',150),content=field(body.content,'Texto',100000);(await storageCheck(user,Buffer.byteLength(content)));(await run('INSERT INTO personal_materials VALUES(?,?,?,?,?)',id(),user.id,title,content,now()));
      } else if (url.pathname === '/api/preferences') {
        const p = body.preferences || {};
        const clean = { scale: (Number.isFinite(p.scale) && p.scale>=1 && p.scale<=2) ? p.scale : 1, contrast: !!p.contrast, reduced: !!p.reduced, audio: !!p.audio, mascotStage:['child','teen','young','adult'].includes(p.mascotStage)?p.mascotStage:null, large: !!p.large, simple: !!p.simple, mascot: ['young','growing','mature','hidden'].includes(p.mascot) ? p.mascot : 'growing', rewards: p.rewards !== false };
        (await run('UPDATE users SET prefs=? WHERE id=?', JSON.stringify(clean), user.id)); (await record(user, 'preferences'));
      } else if(url.pathname==='/api/pdf-upload'){
        const supplement=field(body.supplement||'','Complemento textual',100000,0);
        (await classAccess(user,body.classId,true));if(body.lessonId){const l=(await lessonAccess(user,body.lessonId,true));if(l.class_id!==body.classId)fail('Selecione uma aula da mesma turma.');}
        if(typeof body.base64!=='string'||!/^[A-Za-z0-9+/]*={0,2}$/.test(body.base64))fail('Arquivo inválido.');
        const bytes=Buffer.from(body.base64,'base64');if(bytes.length>5*1024*1024)fail('O PDF deve ter até 5 MB.',413);if(bytes.subarray(0,5).toString()!=='%PDF-')fail('O arquivo deve ser um PDF.');
        (await storageCheck(user,bytes.length));
        const filename=field(body.filename,'Nome do arquivo',200).replace(/[\r\n\\/]/g,'_');
        const documentId=body.requestId?'upload:'+user.id+':'+field(body.requestId,'Identificador',100):id();const previous=await get('SELECT * FROM documents WHERE id=?',documentId);if(previous){if(previous.class_id!==body.classId||previous.lesson_id!==(body.lessonId||null))fail('O anexo já foi salvo em outra aula.',409);return send(200,await state(user));}await run('INSERT INTO documents VALUES(?,?,?,?,?,?,?,?)',documentId,body.classId,body.lessonId||null,field(body.title,'Título',150),filename,bytes.length,bytes,new Date().toISOString());await savePdfText(documentId,bytes,supplement);
      } else if (url.pathname === '/api/classes') {
        if (user.role !== 'teacher') fail('Somente professores podem criar turmas.', 403);
        const requestId = body.requestId ? field(body.requestId, 'Identificador da solicitação', 80) : null;
        if (requestId && (await get('SELECT class_id FROM creation_requests WHERE request_id=? AND owner=?', requestId, user.id))) return send(200,(await state(user)));
        if((await get('SELECT count(*) AS n FROM classes WHERE owner=?',user.id)).n>=3)fail('Esta versão permite até três turmas por professor. Turmas adicionais estão planejadas; nenhuma cobrança foi ativada.',409);
        const classId=id(),title=field(body.title,'Nome da turma',100),subject=field(body.subject,'Disciplina',100);
        const statements=[db.prepare('INSERT INTO classes VALUES(?,?,?,?,?)').bind(classId,user.id,title,subject,crypto.randomBytes(5).toString('hex').toUpperCase())];
        if(requestId)statements.push(db.prepare('INSERT INTO creation_requests VALUES(?,?,?)').bind(requestId,user.id,classId));
        await db.batch(statements);
      } else if (url.pathname === '/api/join') {
        if (user.role !== 'student') fail('Esta ação é para estudantes.', 403);
        const c = (await get('SELECT * FROM classes WHERE code=?', field(body.code, 'Código', 20).toUpperCase()));
        if (!c) fail('Código de turma não encontrado. Confira com seu professor.');
        (await run('INSERT OR IGNORE INTO enrollments VALUES(?,?)', c.id, user.id));
      } else if (url.pathname === '/api/lessons') {
        (await classAccess(user, body.classId, true));
        (await run('INSERT INTO lessons VALUES(?,?,?,?,?,?,?,?)', id(), body.classId, field(body.title, 'Título', 150), field(body.description || 'Aula presencial', 'Descrição', 1000), field(body.content, 'Conteúdo', 50000), 'planned', String(body.question || '').slice(0, 2000), String(body.answer || '').slice(0, 4000)));
      } else if (url.pathname === '/api/lesson-status') {
        const l = (await lessonAccess(user, body.lessonId, true));
        const next = { planned: 'live', live: 'ended' }[l.status];
        if (body.status !== next) fail('Transição de aula inválida.');
        (await run('UPDATE lessons SET status=? WHERE id=?', next, l.id));
      } else if (url.pathname === '/api/materials') {
        (await classAccess(user, body.classId, true));
        if (body.lessonId) { const l = (await lessonAccess(user, body.lessonId, true)); if (l.class_id !== body.classId) fail('O material e a aula devem pertencer à mesma turma.'); }
        (await storageCheck(user,Buffer.byteLength(String(body.content||''))));
        (await run('INSERT INTO materials VALUES(?,?,?,?,?,?)', id(), body.classId, body.lessonId || null, field(body.title, 'Título', 150), field(body.content, 'Texto do material', 100000), body.authorized ? 1 : 0));
      } else if (url.pathname === '/api/material-delete') {
        const m = (await get('SELECT * FROM materials WHERE id=?', body.id)); if (!m) fail('Material não encontrado.', 404); (await classAccess(user, m.class_id, true)); (await run('DELETE FROM materials WHERE id=?', m.id));
      } else if (url.pathname === '/api/help') {
        const l = (await lessonAccess(user, body.lessonId));
        if (user.role !== 'student' || l.status !== 'live') fail('Você pode pedir ajuda como estudante durante uma aula em andamento.');
        (await run('INSERT INTO help VALUES(?,?,?,?,?,?,?)', id(), l.id, user.id, String(body.body || 'Gostaria de ajuda com a aula.').slice(0, 2000), 'sent', '', now())); (await record(user, 'help'));
      } else if (url.pathname === '/api/help-response') {
        const h = (await get('SELECT * FROM help WHERE id=?', body.id)); if (!h) fail('Pedido não encontrado.', 404); (await lessonAccess(user, h.lesson_id, true));
        const allowed = { sent: ['received','attending','answered'], received: ['attending','answered'], attending: ['answered'], answered: [] };
        if (!allowed[h.status].includes(body.status)) fail('Transição de atendimento inválida.');
        const response = body.status === 'answered' ? field(body.response, 'Resposta', 4000) : h.response;
        (await run('UPDATE help SET status=?,response=? WHERE id=?', body.status, response, h.id));
      } else if (url.pathname === '/api/activity') {
        const l = (await lessonAccess(user, body.lessonId)); if (user.role !== 'student' || !l.question) fail('Atividade indisponível.');
        if (!['deferred','answered'].includes(body.state)) fail('Estado inválido.');
        const answer = body.state === 'answered' ? field(body.answer, 'Sua resposta', 4000) : '';
        (await run('INSERT INTO submissions VALUES(?,?,?,?,?,?) ON CONFLICT(lesson_id,student) DO UPDATE SET answer=excluded.answer,state=excluded.state,created=excluded.created', id(), l.id, user.id, answer, body.state, now()));
        return send(200, { ...state(user), feedback: body.state === 'answered' ? (l.answer ? `Referência do professor: ${l.answer}. Compare com sua resposta; o professor pode complementar o feedback.` : 'Resposta registrada. O professor poderá acompanhar sua atividade.') : 'Atividade adiada. Você pode retomá-la quando quiser.' });
      } else if (url.pathname === '/api/assistant') {
        const l = (await lessonAccess(user, body.lessonId)); field(body.question, 'Pergunta', 2000); (await record(user, 'question'));
        const library=await librarySources(user,l.class_id,{lessonId:l.id});
        let sources=library.sources;
        sources.push({id:l.id,title:'Conteúdo da aula: '+l.title,content:l.content});
        
        sources=rankLibrarySources(sources,body.question).chunks;
        if (localAI.enabled && sources.length) {
          try {
            const answer = await localAI.answer(body.question, sources,{history:safeHistory(body.history)});
            return send(200, {mode:'cloud-ai',ai:true,warnings:library.warnings,message:`IA na nuvem · confira a resposta com os materiais e o professor.\n\n${answer}`,passages:sources.slice(0,3).map(s=>({source:s.title,id:s.id,text:s.content.slice(0,450)}))});
          } catch { /* Mantém a busca textual disponível quando o modelo local falha. */ }
        }
        // Consulta literal a materiais; não é um modelo de IA nem uma resposta gerada.
        const words = body.question.toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g,'').match(/[a-z0-9]{4,}/g) || [];
        const candidates = sources.flatMap(s => s.content.split(/(?<=[.!?])\s+|\n+/).map(text => ({ source: s.title, id: s.id, text, score: words.filter(w => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').includes(w)).length })));
        const passages = candidates.filter(x => x.score > 0).sort((a,b) => b.score-a.score).slice(0,3);
        return send(200, { mode: 'material-search', ai: false, warnings:library.warnings, passages, message: passages.length ? 'Encontrei estes trechos nos materiais autorizados. Esta é uma busca textual, sem IA conectada.' : 'Não encontrei um trecho correspondente nos materiais autorizados. Você pode reformular a busca ou pedir ajuda ao professor. A IA ainda não está conectada.' });
      } else fail('Rota não encontrada.', 404);
      return send(200, (await state((await get('SELECT * FROM users WHERE id=?', user.id)))));
    } catch (error) { if (!res.headersSent) send(error.status || 500, { error: error.status ? error.message : 'Não foi possível concluir. Tente novamente.' }); }
  }
  await handle(req,res);
  return response;
