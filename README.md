# EduAcessível

Plataforma de aprendizagem inclusiva idealizada por Geovana Calixto.

Estudo livre com IA, ambientes de professor e estudante e recursos de acessibilidade.

## Netlify

Importe este repositório. netlify.toml configura a compilação e a API. Provisione Netlify Database e aplique netlify/database/migrations/202612150001_initial.sql antes de testar contas. PDFs ficam no Netlify Blobs, acessíveis somente por rotas autenticadas.

Configure GROQ_API_KEY como segredo de Functions. EDU_AI_MODEL é opcional (padrão openai/gpt-oss-20b). Não ativar plano pago para os testes.

## Verificação

Node 22.13 ou superior. Execute npm ci e npm run test:netlify. O teste usa PostgreSQL embarcado e armazenamento de arquivos em memória; a integração hospedada e a IA real ainda precisam ser verificadas.

## Segurança

Nunca publique chaves, senhas, sessões, banco de produção ou PDFs de usuários. O estudo livre encaminha a pergunta e materiais pessoais de contexto ao provedor de IA.
