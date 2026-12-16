# Segurança

Defesa em profundidade; nada aqui é "segurança absoluta".

| Camada | O que existe | Verificação |
|---|---|---|
| Senhas | Argon2id (`t=3, m=64 MiB, p=2`, configurável); política (tamanho, comuns, identidade) | testes de política; Argon2 real: não testado aqui |
| Sessão | JWT de 15 min (HS256 fixo, `iss/aud/exp/nbf/jti` obrigatórios); refresh opaco rotativo, hash no banco, reutilização derruba a sessão; logout invalida no servidor | testes + E2E |
| Navegador | token só em memória; refresh em cookie `HttpOnly; SameSite=Strict; Path=/api/v1/auth` (`Secure` em produção); CSRF assinado + checagem de Origin | E2E confere flags e ausência de localStorage |
| Limites | por IP/conta/rota, bloqueio progressivo com teto, Redis compartilhado (cai para memória se o Redis falhar) | testes unitários |
| Acesso a dados | UUID v4 + **dono checado no servidor** (404 para alheio) em projetos, caixas, samples, kits, áudio e exportação | cenários com dois usuários |
| Injeção | SQLAlchemy parametrizado; listas permitidas; JSON validado por esquema | cenários de SQL injection (fake stack) |
| XSS | React escapa; sem `dangerouslySetInnerHTML`; CSP sem `unsafe-*`; nenhum script/estilo inline | E2E sem violações de CSP |
| Uploads | WAV validado pelo conteúdo, regravado limpo (sem metadados), limites de tamanho/duração/cota, nome aleatório, fora do código | testes com arquivos hostis |
| Arquivos | nunca por link público; sempre rota autenticada com dono | cenários |
| Auditoria | eventos de conta e do estúdio, sem senhas/tokens; retenção por comando | testes |
| Configuração | segredos só em ambiente; produção **não inicia** com segredo fraco/CORS aberto/SQLite/debug | testes |
| LGPD | minimização (IP mascarado em sessões), retenção (`flask cleanup-data`); **falta**: fluxo de exclusão/exportação pelo usuário | ver KNOWN_ISSUES |


## Acréscimos desta etapa
| Camada | O que existe | Verificação |
|---|---|---|
| Limites de plano | só no servidor; consumo atômico (linha travada); estorno uma vez por operação | testes de concorrência e de plano |
| Pagamentos | webhook com **assinatura HMAC**; o servidor **consulta o provedor** (nunca confia no corpo nem no retorno do navegador); valor/moeda conferidos; idempotência; sem cobrança duplicada | testes (provedor simulado); Mercado Pago real: não testado |
| Proprietário/Admin | um e-mail verificado (`OWNER_EMAIL`), recalculado do banco a cada requisição; papel `admin` do banco não vale para outros; sem rota para conceder; admin só por CLI | testes dedicados |
| Assistente | propõe, usuário autoriza; ids e argumentos do modelo desconfiados (dono, projeto da conversa, ensaio sem gravar); contexto só do próprio usuário; nomes higienizados; auditoria sem o texto da conversa | testes |
| Uploads de áudio | tipo pelo conteúdo, limites de tamanho/duração, decodificação sem shell e com `-protocol_whitelist pipe` (MP4/M4A: arquivo temporário 0600 apagado em seguida, `-f mov`, só o protocolo `file`, referências externas do MP4 desligadas, que é o padrão do ffmpeg); a rota de referência aceita até 40 MB e as demais seguem `MAX_UPLOAD_BYTES`; arquivo guardado privado e autenticado | testes |
| LGPD | exportação e exclusão (com senha e limite de tentativas); conversas e referências apagadas; pagamentos sem vínculo | testes |
| Segredos | chaves de IA e pagamento só em variáveis de ambiente; produção recusa configuração insegura (`PLANS_ENFORCED` desligado, token de teste, URL sem https) | testes |
| **Lacunas** | sem 2FA do administrador; sem captcha; sem teste de invasão; sem monitoramento de erros integrado | `KNOWN_ISSUES.md` |
