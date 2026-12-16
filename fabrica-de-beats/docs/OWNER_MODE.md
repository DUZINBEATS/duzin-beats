# Modo proprietário (acesso de testes exclusivo do dono)

**Estado: IMPLEMENTADO E TESTADO** (servidor, fluxo no navegador e CLI). Não existe para clientes.

## O que dá
Para a **única** conta cujo e-mail é igual a `OWNER_EMAIL` (e-mail confirmado, conta ativa):
- painel administrativo (`/admin`) e todas as rotas de administração;
- plano interno **"Proprietário"** (nunca listado nem vendável) com **todos os recursos Premium** (kits e samples próprios, MP3, assistente de IA por texto **e voz**, fila prioritária, acesso antecipado);
- **uso ilimitado** de gerações, novas versões de caixa, Beat Boxes por projeto, projetos, exportações (WAV/MP3/MIDI/stems), importações de samples e referências, comandos de IA — o consumo é só registrado (aparece na conta como "ilimitado");
- sem teto de **taxa** nas regras de recursos (gerações, exportações, renders, importações, assistente). Login e troca de senha continuam com limites.

Continuam valendo os **limites técnicos de segurança** (tamanho máximo de arquivo, uma geração ativa por vez, validação de entrada, limite global por IP): "ilimitado" não significa "sem proteção do servidor".

## Como é validado (tudo no servidor, a cada requisição)
`app/security/owner.py`: `is_owner = OWNER_EMAIL definido AND e-mail da conta == OWNER_EMAIL (sem diferença de maiúsculas/espaços) AND e-mail confirmado AND conta ativa`.
- Nada vem do navegador: não há flag no JWT, no cookie, no corpo ou no cabeçalho. O papel (`Principal.role`) e `is_owner` são recalculados do banco a cada chamada.
- O papel `admin` gravado no banco **não vale para outras contas** (é rebaixado a `user` na hora). Trocar `OWNER_EMAIL` tira o poder do dono antigo imediatamente.
- `dono+qualquer@...`, outro domínio, e-mail não confirmado ou conta suspensa **não** são proprietário (teste).
- Não há rota/painel/parâmetro que conceda o modo; o plano "owner" não existe no banco (`/admin/.../plan` com "owner" → 404). O proprietário não pode ser suspenso nem excluído pela interface; não compra plano (`409 owner_account`).
- **Pré-cadastro com o e-mail do dono**: o invasor não confirma o e-mail (não entra e não ganha nada). Se a conta já existir, `create-admin` **troca a senha**, confirma o e-mail e derruba as sessões.

## Como criar a sua conta
1. No `backend/.env`: `OWNER_EMAIL=seu@email.com` (o `setup.ps1` pergunta).
2. No servidor/terminal: `flask --app run create-admin` (pede e-mail, usuário e senha forte). **Só aceita o e-mail de `OWNER_EMAIL`**; sem a variável, recusa.
3. Entre normalmente pela tela de login. Em **Conta** aparece "Modo proprietário"; o link **Admin** aparece na barra.

## Riscos que você precisa conhecer
- Quem tiver sua senha/e-mail tem **tudo**. Use senha longa e única e proteja a caixa de e-mail. **2FA para o administrador NÃO está implementado** — recomendação: restringir `/api/v1/admin` e a rota `/admin` por IP no Nginx.
- O modo existe também em produção (é a sua conta de administração). Se não quiser, deixe `OWNER_EMAIL` vazio (então ninguém administra o sistema).
