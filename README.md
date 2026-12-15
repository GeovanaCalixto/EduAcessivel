# EduAcessível

Plataforma de aprendizagem inclusiva idealizada por Geovana Calixto.

Estudo livre com IA, ambientes de professor e estudante e recursos de acessibilidade.

## Estado

Fonte da versão Cloudflare. Migração para Netlify em preparação; este código ainda não é um deploy Netlify. IA Groq aguarda chave secreta no servidor.

## Verificação

Node 22.13 ou superior. Execute `npm test`. O build Cloudflare requer `.openai/hosting.json` com os vínculos DB (D1) e BUCKET (R2) do seu ambiente; a identidade privada de hospedagem não é publicada aqui.

## Segurança

Chaves, senhas, sessões, banco e PDFs de usuários não fazem parte deste repositório. Configure GROQ_API_KEY somente no servidor.
