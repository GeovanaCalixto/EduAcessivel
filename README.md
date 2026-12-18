# EduAcessível

Plataforma de aprendizagem inclusiva idealizada por Geovana Calixto. O assistente Edu combina conversa por texto e voz transcrita, preferências de acessibilidade e apoio às aulas de professores e alunos.

## Recursos

- Cadastro interno, sessões e perfis de professor e estudante.
- Comandos de acessibilidade, leitura em voz alta e ditado conforme o navegador.
- Turmas, agendamento, próximas aulas, anexos por aula e entrada sem repetir o cadastro.
- Biblioteca de textos e PDFs privados, extração de texto selecionável e avisos sobre arquivos que precisam de OCR.
- Transcrição contínua do professor, atualização automática e histórico salvo; o áudio não é armazenado.
- Perguntas ao Edu com os materiais autorizados da aula; estudo livre identificado separadamente.
- Atividade opcional, presença validada pelo professor e mensagens entre participantes da turma.
- Edição e exclusão de aulas e turmas com controle de acesso e confirmação na interface.

## Hospedagem

A instalação atual usa Netlify Functions, Netlify Database (PostgreSQL) e Netlify Blobs privados. A migração para Render e Supabase está preparada. Os arquivos de configuração no repositório não significam que o novo destino já esteja publicado ou que os dados tenham sido transferidos.

O destino usa Node.js 22 no Render, PostgreSQL no esquema privado edu do Supabase e o bucket privado edu-private-pdfs. Groq é chamado exclusivamente pelo servidor. Chaves e senhas ficam fora do código público. A API verifica o acesso antes de servir os documentos.

Consulte [MIGRATION.md](MIGRATION.md) para provisionamento, cópia com backup cifrado, validação e limites gratuitos.

## Desenvolvimento

    npm ci --ignore-scripts
    npm run build:server
    node --test tests/render-server.test.mjs tests/agenda-first.test.mjs

Com as variáveis seguras, npm run db:init prepara o banco e o bucket. npm start inicia o servidor. O Render usa render.yaml e /healthz.

npm run build:netlify mantém o gerador da instalação anterior. Os testes usam PostgreSQL em memória, adaptadores de armazenamento e eventos de voz simulados. Microfone real, dispositivos e tecnologias assistivas precisam de validação no navegador final.

## Limites atuais

PDFs digitalizados como imagem precisam de OCR, ainda não incluído. Apresentações devem ser exportadas como PDF. A fala depende do serviço e da permissão do navegador. Há limite provisório de 20 tentativas de IA por conta/dia UTC, sujeito também às cotas Groq. Planos gratuitos de hospedagem possuem cotas e podem suspender recursos por inatividade ou uso.
