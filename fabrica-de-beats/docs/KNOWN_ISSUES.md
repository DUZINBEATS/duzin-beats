# Problemas conhecidos, limites e o que depende de você

Leia antes de colocar no ar. Estados usados: IMPLEMENTADO E TESTADO · IMPLEMENTADO, MAS NÃO TESTADO · PARCIALMENTE IMPLEMENTADO · DEPENDENTE DE SERVIÇO EXTERNO · NÃO IMPLEMENTADO · BLOQUEADO.

## 1. BLOQUEADO neste ambiente (não pude verificar — rode no seu computador/servidor)
| Item | Por quê | Como verificar |
|---|---|---|
| **PostgreSQL, Redis, RQ/workers, migrações Alembic 0001–0005, repositórios SQLAlchemy, Argon2 real** | sem esses serviços/pacotes aqui. **52 testes ficam pulados** (48 de integração + 4 de Argon2) | `.\scripts\test.ps1` (com `docker compose up -d db redis db-test`) |
| **Build do Vite, `tsc` (tipos), ESLint, `npm audit`** | sem rede para instalar dependências. O frontend foi empacotado com esbuild e testado no Chromium com React 19 (o `package.json` fixa 18.3.1) | `npm run typecheck; npm run lint; npm run build` |
| **Scripts PowerShell, Dockerfiles, Nginx, CI** | sem PowerShell/Docker | `setup.ps1`, `docker build`, `nginx -t` |
| **`pip-audit` das dependências Python** | sem rede | `pip-audit -r requirements.txt` |
| **Testes em celular/tablet reais** | só viewport de 390 px e 1440 px (sem rolagem horizontal) | abrir no aparelho |
| **Voz do assistente** (microfone e fala) | o Chromium sem cabeça não tem reconhecimento de voz | testar no Chrome/Edge/Safari |

## 2. DEPENDE DE CREDENCIAL OU CONFIGURAÇÃO SUA
| O que | Onde | Sem isso |
|---|---|---|
| `SECRET_KEY`, `JWT_SECRET_KEY`, `CSRF_SECRET` | `.env` (o `setup.ps1` gera) | o app **não inicia** em produção |
| `DATABASE_URL`, `REDIS_URL`, `SMTP_*` | `.env` / gerenciador de segredos | sem banco/e-mail reais não há produção |
| **`OWNER_EMAIL`** + `flask --app run create-admin` | `docs/OWNER_MODE.md` | ninguém administra e não há conta Premium de testes |
| **`AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL`** (+ `AI_BASE_URL`) | `docs/AI_ASSISTANT.md` | o assistente responde "não configurado" |
| **`MP_ACCESS_TOKEN`, `MP_WEBHOOK_SECRET`, `API_PUBLIC_URL`** + URL do webhook no painel do Mercado Pago + validação no **sandbox** | `docs/PAYMENTS.md` | o checkout responde 503 (nenhuma cobrança) |
| `ffmpeg` instalado (ou `FFMPEG_PATH`) | servidor | sem MP3 e sem referências MP3/M4A/OGG/FLAC (WAV funciona) |
| Domínio, HTTPS, hospedagem, backups, monitoramento de erros | `docs/INSTALL_PRODUCTION.md` | — |
| Textos jurídicos (razão social, DPO, prazos), **licença das músicas**, política de reembolso, impostos | `docs/BUSINESS_DECISIONS.md` e minutas em `/terms` e `/privacy` | não publique sem advogado |
| Custo real da IA por comando (`AI_COMMAND_BRL`) e cotações de infraestrutura | `backend/scripts/pricing_model.py` | margem real desconhecida |

## 3. NÃO IMPLEMENTADO (nada na interface finge que existe)
- **Sessão profissional completa**: timeline com **clipes** (mover/editar), zoom vertical, marcadores na tela, seleção de trecho, loop de trechos e reprodução a partir de qualquer posição. Existem: Piano Roll com zoom horizontal, transporte, BPM, edição de notas e versões.
- **Piano Roll avançado**: copiar/colar/duplicar notas, grade (snap) selecionável, edição de velocidade por faixa dedicada, atalhos de teclado, **salvamento automático**.
- **Medidores em tempo real** (os medidores do Mixer são reais, mas calculados por versão, não ao vivo).
- **Biblioteca**: busca/tags/presets, importação de **kits ZIP** e de pacotes de instrumentos, famílias novas sem reconstruir, e gestão de instrumentos/kits/conteúdos **pelo painel admin**.
- **Armazenamento S3** (só disco privado local) e **retenção/expiração** do cache de render.
- **Cartão recorrente automático**, cupons, pacotes de créditos, nota fiscal, reembolso pela interface.
- **2FA do administrador** (recomendado: restringir `/admin` por IP no Nginx).
- **Fila prioritária** do Studio (a tela marca "em breve").
- Análise de áudio de referência de **estrutura em compassos** (as seções vêm de mudança de timbre/harmonia, não de compasso) e referência do YouTube além do **player oficial** (BPM/tom manuais).
- Marketplace (nada foi inventado: veja `BUSINESS_DECISIONS.md`).
- Voz do assistente por serviço de nuvem (STT/TTS de provedor): a voz usa o navegador.

## 4. Qualidade e honestidade dos números
- **Ninguém ouviu os beats** (eu não escuto): as medições provam áudio válido, sem estouro/silêncio, graves controlados (energia abaixo de 150 Hz: média 72,6%, máx. 84,5%, antes ~90%), humanização, swing e viradas. Não provam que "soa profissional": **o produtor precisa ouvir `evidence/audio`**.
- **Análise de referência**: BPM certo em 20/20 beats de teste (dentro de 2%); **tom exato em 10/20** (13/20 contando a tonalidade relativa). Trate o tom como sugestão; os `warnings` e a `confiança` aparecem na tela.
- Instrumentos embutidos são **sintetizados** (33), não gravações. Importar samples WAV exige plano Pro/Studio.
- O **assistente** foi testado com provedor roteirizado e servidor HTTP local; a qualidade real da conversa depende do modelo configurado.

## 5. Riscos operacionais
- Renderização e exportação rodam na requisição da API (com limites); em produção use workers.
- Contas descartáveis no Starter: há confirmação de e-mail e limite por IP, **sem captcha**.
- Nada expira no armazenamento privado.
- Sem teste de invasão. A CSP foi validada só no servidor de teste (mesma política no `deploy/nginx.conf`, não executado).
- Se `OWNER_EMAIL` for trocado, o poder do dono antigo some na hora (e a conta nova precisa ser criada com `create-admin`).

## 6. Critérios de "pronto" do enunciado (honesto)
| # | Critério | Estado |
|---|---|---|
| 1–7 | cadastro, projeto, 4 caixas, 5 estilos, identidade própria, edição separada, bancada sem alterar originais | **atendidos** (testes + navegador real) |
| 8 | Sessão permite trabalhar nos padrões | **parcial** (Piano Roll básico; sem timeline de clipes) |
| 9–10 | Mixer e efeitos | **atendidos** |
| 11 | importar instrumentos | **atendido** (Pro/Studio) |
| 12 | exportações | **atendido** |
| 13 | assistente executa ações reais | **atendido na lógica** (propor/autorizar/aplicar testado); **falta testar com a sua chave** |
| 14 | limites Premium no backend | **atendido** |
| 15 | pagamento confirmado pelo gateway | **lógica atendida** com provedor simulado; **falta o sandbox do Mercado Pago** |
| 16 | isolamento de usuários | **atendido** |
| 17 | celular e desktop | **parcial** (viewports) |
| 18 | instalação em ambiente limpo testada | **NÃO** (documentada) |
| 19 | testes automatizados passam | **atendido** onde rodam (268 executados, 0 falhas); 52 pulados por falta de serviços |
| 20 | implantação documentada sem dependências ocultas | **documentada**, **não executada** |

**Conclusão: o produto NÃO está 100% finalizado.** Está funcional e testado no que o ambiente permitiu; os itens das seções 1–3 ainda precisam de você ou de uma próxima etapa.
