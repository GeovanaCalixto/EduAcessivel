# Migração do EduAcessível

Destino preparado: aplicativo Node.js no Render (Free); PostgreSQL e PDFs privados no Supabase (Free). A troca só deve ocorrer depois da cópia e dos testes. O Netlify permanece como origem enquanto a migração estiver pendente.

## Preparação

Conectar Render, Supabase e Netlify. Criar um projeto Supabase no plano gratuito e escolher a região mais próxima disponível. Não usar o PostgreSQL gratuito do Render como banco definitivo: ele tem expiração. O aplicativo usa o PostgreSQL do Supabase.

No Supabase, usar a conexão PostgreSQL com pooler de sessão quando o ambiente precisar de IPv4. Todas as tabelas da aplicação ficam no esquema privado `edu`, sem permissão para os papéis anônimos do Supabase. O cadastro continua sendo o cadastro interno do Edu; os hashes de senha são preservados na migração. Os visitantes precisarão entrar novamente no novo endereço.

Configurar somente no servidor: `DATABASE_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `GROQ_API_KEY`. O modelo opcional é `EDU_AI_MODEL`. Quando necessário, fornecer o certificado da autoridade do banco em `DATABASE_CA_CERT`; a validação TLS permanece ativa. A URL do aplicativo vem de `RENDER_EXTERNAL_URL` ou `APP_ORIGIN`.

Nenhuma dessas credenciais deve ser colocada na conversa, no GitHub ou em arquivos públicos. Arquivos `.env*` e `.migration-private/` são ignorados pelo Git.

## Provisionamento e transferência

1. Executar `npm ci --ignore-scripts`.
2. Com as variáveis seguras do destino, executar `npm run db:init`. Isso aplica as migrações com controle de versão e cria o bucket privado `edu-private-pdfs`, com PDF de até 5 MB.
3. Obter acesso PostgreSQL da origem e acesso aos Blobs do site antigo. No ambiente local da transferência, acrescentar `SOURCE_DATABASE_URL`, `SOURCE_NETLIFY_SITE_ID`, `SOURCE_NETLIFY_AUTH_TOKEN` e uma `MIGRATION_BACKUP_KEY` aleatória com 32 bytes em Base64. Guardar a chave separadamente do backup. O certificado da origem, quando necessário, fica em `SOURCE_DATABASE_CA_CERT`.
4. Suspender alterações pelo professor e pelos alunos durante a cópia. A leitura do site pode continuar. Executar `node scripts/migrate-netlify-supabase.mjs` com as variáveis carregadas pelo gerenciador seguro ou por `node --env-file=.env.migration`.
5. A cópia exige destino vazio, cria backup AES-256-GCM, preserva IDs, hashes de senha, vínculos e chaves dos PDFs. Confere conteúdo das tabelas, SHA-256 dos PDFs e alterações na origem. As sessões antigas não são copiadas; as contas permanecem com suas senhas. Falhas impedem o commit das tabelas do destino. PDFs já copiados podem ficar no bucket privado e são verificados e reaproveitados na retomada. A origem não é apagada.
6. Publicar pelo `render.yaml` com o plano Free. O build é `npm ci --ignore-scripts && npm run build:server`; o início é `npm start`; a verificação de disponibilidade é `/healthz`.
7. Testar login de professor e aluno, turmas, calendário, anexos, consulta do Edu, mensagens, presença e transcrição entre dispositivos. Confirmar os totais do manifesto privado e testar o arquivo de cada turma.
8. Divulgar o novo endereço somente após a verificação. O subdomínio `netlify.app` pertence ao Netlify e não é transferível; o Render oferece um endereço `onrender.com`, sujeito à disponibilidade do nome. Remover a instalação antiga é uma etapa separada, depois da confirmação de que não faltam dados.

## Limites dos planos gratuitos

Render pode suspender o servidor após 15 minutos sem tráfego; a próxima abertura pode levar aproximadamente um minuto. O sistema de arquivos do servidor é temporário: nenhuma conta ou PDF é armazenado nele. Supabase Free pode pausar um projeto após pouca atividade por uma semana, com 500 MB de banco e 1 GB de arquivos. A franquia da aplicação deve ser ajustada quando o uso total se aproximar do limite do projeto. Não há garantia de serviço sem interrupções nesses planos.

Documentação oficial consultada: https://render.com/docs/free, https://render.com/docs/faq, https://supabase.com/docs/guides/platform/free-project-pausing, https://supabase.com/docs/guides/database/tables, https://supabase.com/docs/guides/storage/buckets/fundamentals.
