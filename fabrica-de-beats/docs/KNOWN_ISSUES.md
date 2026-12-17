# Problemas conhecidos, limites e o que depende de você

Leia antes de colocar no ar. Estados usados: IMPLEMENTADO E TESTADO · IMPLEMENTADO, MAS NÃO TESTADO · PARCIALMENTE IMPLEMENTADO · DEPENDENTE DE SERVIÇO EXTERNO · NÃO IMPLEMENTADO · BLOQUEADO.

## 1. BLOQUEADO neste ambiente (não pude verificar — rode no seu computador/servidor)
| Item | Por quê | Como verificar |
|---|---|---|
| **PostgreSQL e Redis reais, worker RQ rodando de verdade** | sem esses serviços aqui. Migrações 0001–0006, repositórios SQLAlchemy e Argon2 **rodaram** (SQLite). A fila RQ só foi testada com fakeredis (enfileira com timeout de 1800 s e 2 novas tentativas). **1 teste pulado**: comparação modelos × migrações, só no PostgreSQL | `.\scripts\test.ps1` (com `docker compose up -d db redis db-test`) |
| **`pip-audit -r requirements.txt` completo** | rodado só sobre as versões fixadas, sem resolver dependências (`--no-deps`). Veja a seção 5 | `pip-audit -r requirements.txt` |
| **Scripts PowerShell, Dockerfiles, Nginx, CI** | sem PowerShell/Docker | `setup.ps1`, `docker build`, `nginx -t` |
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
- **Postar no YouTube automaticamente** (pedido inicial): não há integração com a API/OAuth do YouTube. Depende da sua conta Google, da aprovação do app e da decisão sobre direitos.
- Referência por **link** (YouTube etc.): proibido por regra. Só arquivo enviado com autorização. O player oficial continua só como guia de ouvido.
- **Voz separada para o usuário ouvir ou baixar**: a voz é separada (Spleeter), mas só serve para medir onde há voz e para tirá-la antes de transcrever melodia e harmonia. Oferecer o arquivo exigiria gravar áudio derivado da música do usuário, rota nova e cobrança de stems pelo plano: decisão sua.
- Motor de referência: **nome** do instrumento da gravação (só timbre medido), **separador hospedado** (API paga) e **worker com GPU** (a interface existe, falta o adaptador e as credenciais), **SoundFonts/FluidSynth** para timbres melhores e compasso diferente de 4/4.
- Marketplace (nada foi inventado: veja `BUSINESS_DECISIONS.md`).
- Voz do assistente por serviço de nuvem (STT/TTS de provedor): a voz usa o navegador.

## 4. Qualidade e honestidade dos números
- **Ninguém ouviu os beats** (eu não escuto): as medições provam áudio válido, sem estouro/silêncio, graves controlados (energia abaixo de 150 Hz: média 72,6%, máx. 84,5%, antes ~90%), humanização, swing e viradas. Não provam que "soa profissional": **o produtor precisa ouvir `evidence/audio`**.
- **Análise de referência** (motor novo, música inteira; números completos em `docs/REFERENCE_ENGINE.md`). Com gabarito, em 10 músicas sintéticas, na configuração padrão (Spleeter + Basic Pitch):
  - BPM 10/10 e tom exato 8/10 (10/10 contando o relativo);
  - raiz dos acordes 0,94 e notas do baixo só 0,33;
  - sem os pesos do Spleeter (DSP): tom 6/10, acordes 0,84, baixo 0,26.

  Com instrumentos amostrados (benchmark realista), os números caem: acordes 0,88, baixo F1 0,64, caixa 0,50. Com Demucs (opcional): tom 9/10, acordes 0,96, baixo 0,59. Em músicas reais não há gabarito, só consistência. Trate tom e acordes como sugestão.
- **Ninguém ouviu as caixas geradas por referência** (`evidence/reference*/`). Não há avaliação de produtores. Não dá para afirmar qualidade profissional.
- **Teste com 3 funks reais enviados pelo proprietário** (16/12/2026, pelo site, em modo de desenvolvimento): os três passaram de ponta a ponta (envio do MP4, análise, 4 caixas, exportação). Medido nesse teste:
  - ~~o site sugeriu "Trap" para os três funks~~ **CORRIGIDO em 17/12/2026**: os três agora saem como Funk. No conjunto de calibração (20 sintéticas + 3 funks reais) a sugestão acerta 18 de 23, contra 10 de 23 antes. **Ainda erra**: drill sintético sai como trap, e uma das músicas de sertanejo sai como funk. Com só 3 funks reais na calibração, não dá para garantir o acerto em outros funks;
  - o site avisou "andamento varia" (±5% a ±12%) nos três. Funk produzido em DAW tem andamento fixo: o mais provável é erro da grade, não variação real (sem gabarito para provar);
  - confiança do tom 43% (300 no 7) e 27% (clipe de 40 s): baixa;
  - ~~volume das caixas ~−15 LUFS~~ **CORRIGIDO em parte em 17/12/2026** (master com limitador): as caixas agora saem entre −9,3 e −10,3 LUFS no MP3 de 192 kbps, com true peak entre −1,4 e −2,0 dBTP. A faixa comercial "300 no 7" está a −8,8 LUFS. O que falta:
    - **o volume para no orçamento de compressão** (redução média de 2,0 dB). No "300 no 7" as caixas ficam 1,2 a 1,5 dB abaixo da faixa comercial. Subir mais exige comprimir mais: de 2,0 para 2,5 dB de redução, o volume só subia ~0,25 dB. Ninguém ouviu se 2,0 dB já soa "esmagado";
    - **comprimir os ataques confunde a análise de andamento**: com o limitador, a confiança do andamento das caixas geradas cai de 0,89 para ~0,85. Com orçamento de 2,5 dB, uma caixa de drill de 145 BPM era lida como 116 BPM. É provável que o mesmo aconteça com músicas muito comprimidas enviadas como referência, mas isso não foi medido;
    - **ninguém ouviu as caixas com o limitador**: volume e pico estão medidos, mas a escuta não foi feita;
    - **MP3 de bitrate baixo pode perder volume**: quando o MP3 passa de −1 dBTP, a correção baixa o pico e, com ele, o volume. No teste com teto forçado de −1 dBTP, a perda chegou a ~1,9 dB a 128 kbps (a 320 kbps, menos de 1,5 dB). Com o teto padrão de −2 dBTP, as caixas medidas (funk, trap e pagode, a 128 e 320 kbps) já saíram abaixo de −1 dBTP, sem precisar da correção;
    - o render de uma caixa de 190 s ficou ~2× mais lento (de ~9 s para 15–18,5 s).
  - **música sem instrumento harmônico medido não ganha camada de acordes** (desde 17/12/2026): no "300 no 7" (só bateria e baixo em 87% dos compassos), as caixas saem com 8 faixas, sem pad, e o site mostra "Acordes: não medidos". Isso é fiel à referência, mas quem quiser acordes precisa adicionar à mão. A regra (instrumento em ≥ 25% dos compassos e "outros" a ≥ −20 dB da música) foi calibrada com poucas músicas reais.
- Instrumentos embutidos são **sintetizados** (33), não gravações. Importar samples WAV exige plano Pro/Studio.
- O **assistente** foi testado com provedor roteirizado e servidor HTTP local; a qualidade real da conversa depende do modelo configurado.

## 5. Riscos operacionais
- **Dependências com falhas conhecidas** (`pip-audit` de 16/12/2026, versões fixadas **antes** desta etapa):
  - **PyJWT 2.10.1**: 17 alertas, corrigidos na 2.15.0;
  - **python-dotenv 1.0.1**: corrigido na 1.2.2;
  - pytest 8.3.3 (só desenvolvimento): corrigido na 9.0.3.

  O CI roda `pip-audit` e **vai falhar** até a atualização. Ela não foi feita porque mexe na autenticação, que ficou fora do escopo desta etapa. **Faça antes de publicar.** O `npm audit --omit=dev` não acusou nada.
- **PC de 4 GB**: o pico medido foi de ~1 GB (música de 2 min) a ~1,5 GB (10 min), no Linux. Só a análise com o Spleeter, numa música de 10 min: 1,27 GB e 161 s com as 2 threads padrão. Num Windows com navegador aberto fica no limite. Os testes não rodaram num PC de 4 GB de verdade.
- **Demucs em produção** é decisão jurídica: os pesos não têm licença clara. O padrão é o Spleeter (MIT). Sem os pesos do Spleeter instalados (`prepare-models`), a análise cai no método leve, que não separa a voz, e avisa.
- **Limites do Spleeter** (medidos na Fase 1, `docs/PIPELINE_AUDIT.md`):
  - voz ~3 dB pior que a do Demucs;
  - coro sintético ou voz de timbre instrumental **não é reconhecido** como voz;
  - com canto real, ~9% das notas de melodia ainda vêm da voz (meta era < 3%);
  - bumbo F1 0,86 → 0,82 em relação ao método leve;
  - análise ~3× mais lenta que o método leve.
- **Linha de baixo sem teto de semelhança** (achado de 16/12/2026, ainda não corrigido):
  - a melodia nova tem teto: no máximo 30% das notas iguais às da referência;
  - o baixo não tem. No modo inspirado ele mantém o ritmo e as fundamentais e quintas da referência e troca só parte das notas de passagem (`Builder.bass`, em `refengine/reconstruct.py`). Em música real, `bass_pitch_match` deu de 0,2 a 1,0;
  - um riff de baixo marcante pode ser elemento protegido;
  - a decisão é do proprietário: criar um teto para o baixo, variar o ritmo ou aceitar o risco. Não foi alterado sem essa decisão.
- **Achados da auditoria de 16/12/2026** (`docs/PIPELINE_AUDIT.md`; o primeiro e o do master foram corrigidos):
  - ~~**Falso "voz presente"**~~ **CORRIGIDO na Fase 1**:
    - antes, com o Demucs, 3 de 5 músicas instrumentais saíam com voz em 100% dos compassos;
    - agora a regra compara o stem de voz com a música, compasso a compasso, e mostra 0/10 instrumentais com voz (Spleeter) e 0/5 (Demucs), com 10/10 detectadas quando há voz (`evidence/audit/analysis_realistic_spleeter.json`);
    - sem separação, a presença é "desconhecida", não "ausente";
  - **o baixo do modo inspirado é a linha da referência**: em "Vibe Ace", 100% dos ataques e ~77% das notas são iguais, com trechos de até 54 notas seguidas. A métrica interna `bass_pitch_match` compara por índice e subestima a cópia (0,49 registrado contra 0,76 real na caixa 3);
  - **as quatro caixas não são quatro interpretações**: a bateria tem o mesmo padrão nas quatro, a harmonia é idêntica nas caixas 1–3 e as caixas 1 e 3 usam os mesmos instrumentos;
  - **melodia nova sem estrutura**: 0% de motivos repetidos e ~50% de notas do acorde nos tempos fortes;
  - ~~**master sem limitador**: true peak −0,15 dBTP, que estoura na conversão para MP3/streaming~~ **CORRIGIDO em 17/12/2026**: limitador com teto de −2 dBTP e conferência do MP3 depois de codificado (≤ −1 dBTP);
  - **caixa/palma**: F1 0,41–0,46 em instrumentos amostrados, **mesmo com stem de bateria limpo**. O transcritor usa moldes dos sons da própria biblioteca;
  - **instrumentos não são identificados**: o motor só escolhe o sintetizador mais parecido entre 3 e 7 opções. Por timbre puro, acertou a família da melodia em 4 de 8 músicas;
  - **pagode**: melodia com F1 de 0,11–0,20 (o cavaquinho denso vira "melodia").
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
| 19 | testes automatizados passam | **atendido** onde rodam (357 aprovados, 0 falhas, 1 pulado só PostgreSQL; frontend 14; ponta a ponta 85 verificações) |
| 20 | implantação documentada sem dependências ocultas | **documentada**, **não executada** |

**Conclusão: o produto NÃO está 100% finalizado.** Está funcional e testado no que o ambiente permitiu; os itens das seções 1–3 ainda precisam de você ou de uma próxima etapa.
