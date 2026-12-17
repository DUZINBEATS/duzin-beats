# O que mudou nesta etapa

## Som das caixas: volume de master, funk reconhecido e fim dos acordes inventados
Três defeitos achados no teste com 3 funks reais (16/12/2026) foram corrigidos e medidos de novo pelo site.

- **Master com limitador e alvo de volume** (`app/music/dsp/loudness.py`, novo):
  - loudness integrado BS.1770-4 e true peak com sobreamostragem de 8×;
  - limitador com antecipação de 5 ms;
  - teto de **−2 dBTP**, como o Spotify recomenda para master acima de −14 LUFS;
  - alvo por estilo: funk e trap −9, drill −9,5, pagode e sertanejo −10 LUFS.

  O efeito `limiter` só vale no master (`effect_master_only`, `limiter_duplicated`). As caixas novas já saem com compressor + limitador. Os stems exportados não passam pelo limitador.
- **Orçamento de compressão**: o ganho sobe por aproximação (método da secante) e para quando a redução média chega a **2,0 dB** (`MAX_MEAN_GR_DB`), mesmo sem bater o alvo. O motivo fica em `limited_by`.

  No "300 no 7", cada dB de ganho a mais só rendia ~0,25 dB de volume. Chegar a −9 LUFS exigiria 3,4 dB de redução média e mais de 3 dB em 45% do tempo.

  Por que 2,0 e não 2,5 dB, medido em 60 caixas geradas (3 sementes):
  - de 2,0 para 2,5 dB de redução, o volume só sobe 0,14 dB em média (~0,25 dB no "300 no 7"), abaixo do que se percebe, e os ataques perdem mais;
  - a suíte de testes pegou o efeito: com 2,5 dB, uma caixa de drill de 145 BPM passou a ser lida como 116 BPM pela análise de andamento do próprio site.

  Limitar, com qualquer orçamento, baixa a confiança do andamento dessas caixas de 0,89 para ~0,85: é o preço de comprimir os ataques. Ninguém ouviu ainda, então o valor é prudente, não definitivo.
- **MP3 conferido depois de codificado**: o MP3 é decodificado e o true peak medido. Se passar de −1 dBTP, o PCM passa por um limitador e é recodificado, no máximo duas vezes. O ganho nunca sobe.

  Motivo, medido: com teto de −1 dBTP no WAV, 11 de 12 caixas passavam de −1 no MP3, com até +0,77 dBTP a 128 kbps. Com teto de −2 dBTP, todas as caixas geradas ficaram ≤ −1,07 dBTP no MP3 a 128 e 320 kbps.
- **Acordes só com instrumento harmônico medido** (`refengine-1.2`, `ref-1.1`):
  - a função `harmony_reliability` só aceita a harmonia se houver instrumento melódico/harmônico em ≥ 25% dos compassos e se a parte "outros" estiver a ≥ −20 dB da música (a mesma regra da melodia);
  - sem harmonia confiável, o perfil registra `harmony.reliable=false`, sem acordes nem loops, com aviso;
  - as caixas **não ganham camada de acordes**, e a melodia nova segue a escala do tom;
  - o baixo continua igual, guiado pela leitura do próprio baixo.

  Antes, o "300 no 7" (só bateria e baixo em 87% dos compassos, "outros" a −25,8 dB) ganhava um pad de 165 notas, com o acorde trocando em 82 de 104 compassos. Os outros dois funks têm instrumento harmônico medido (cobertura 1,0 e 0,9) e mantêm os acordes. Análises feitas com o motor 1.1 são refeitas.
- **Sugestão de estilo reconhece funk**: ela mede onde cai a caixa. No trap/drill a caixa cai no tempo 3 (meio-tempo); no funk ela se espalha pela síncope.
  - Conjunto de calibração (20 músicas sintéticas + os 3 funks reais): **18 de 23 acertos**, contra 10 de 23 antes. Os 3 funks reais agora saem como Funk; antes saíam como Trap.
  - Erros que continuam: drill sintético sai como trap, e uma das músicas de sertanejo sai como funk.
- Interface: o resumo da referência mostra "Acordes: não medidos (sem instrumento harmônico claro na música)" quando for o caso. O efeito Limitador aparece com nome em português no master.
- `scripts/audit_generation.py` passa a usar as mesmas medições de loudness e true peak do motor.

### Medido pelo site (17/12/2026; MP3 de 192 kbps; mesmas 3 referências)
| Referência | Estilo sugerido (antes → agora) | Caixas antes | Caixas agora | Referência |
|---|---|---|---|---|
| 300 no 7 (190 s) | Trap → **Funk** | −15,1 a −15,7 LUFS | −10,0 a −10,3 LUFS, −1,4 a −1,7 dBTP, **8 faixas, sem pad de acordes** | −8,8 LUFS |
| clipe TikTok (22 s) | Trap → **Funk** | −13,9 a −14,6 LUFS | −9,3 a −9,4 LUFS, −1,7 a −2,0 dBTP | −14,2 LUFS |
| clipe TikTok (36 s) | Trap → **Funk** | −13,7 a −15,3 LUFS | −9,9 a −10,2 LUFS, −1,4 a −2,0 dBTP | −14,3 LUFS |

Custo: o render de uma caixa de 190 s passou de ~9 s para 15–18,5 s. As 4 caixas do "300 no 7" levaram 69 s pelo site.
**Ninguém ouviu essas caixas.** Volume e pico estão medidos; se a compressão soa bem, ainda não se sabe.


## Fase 1 do pipeline: separação de voz de verdade (Spleeter) e fim do falso "voz presente"
- **Separação padrão com voz**: `refengine/spleeter.py` roda o **Spleeter 4 stems** (Deezer, código e modelos sob licença MIT) em NumPy puro, sem TensorFlow. Lê o checkpoint oficial sem TensorFlow, confere a forma de cada uma das 200 matrizes e grava um `.npz`. Separa voz, bateria, baixo e outros, em fluxo, bloco a bloco.
- `SEPARATION_BACKEND=auto` (novo padrão): usa o Spleeter quando os pesos estão em `MODELS_DIR`; sem eles, usa o método leve e **avisa** que a voz não foi separada. O Demucs nunca é escolhido sozinho.
- `flask --app run prepare-models` baixa o modelo uma vez (146 MB, SHA-256 fixo), converte e grava ao lado a licença MIT. Também aceita `--from-file` (pacote já baixado). O `setup.ps1` chama o comando.
- **Detecção de voz corrigida** (`pitched.vocal_profile`): compara, compasso a compasso, a energia do stem de voz com a da música. Antes, um instrumental saía com "voz em 100% dos compassos". Sem separação, a presença agora é **desconhecida** (`present: null`), não "ausente".
- **Melodia e harmonia transcritas do instrumental** (`Stems.melodic`): com o Spleeter, as notas saem da parte harmônica de "música − voz". O stem "outros" do modelo passa a decidir em que compassos existe instrumento melódico (`pitched.melodic_layers`, ≥ −20 dB da música). Motivo, medido: o "outros" do Spleeter perdia notas do lead (F1 da melodia 0,48 contra 0,61 do método leve em instrumentais), e uma faixa só de bateria e baixo saía com "melodia presente" por vazamento.
- **Cache de análise mais rigoroso**: uma análise guardada só volta se tiver o mesmo formato, a mesma versão do motor (agora `refengine-1.1`) e o mesmo separador. Análises antigas, com o falso "voz presente" ou sem separação de voz, são refeitas.
- **Análise não cai mais por causa do stdout**: a função `predict()` da Basic Pitch faz um `print()`. Num processo com a saída padrão fechada (worker sem console, servidor cujo log caiu), esse `print` levantava `BrokenPipeError` e a referência terminava em "Erro interno ao analisar". O transcritor agora chama as mesmas etapas internas da biblioteca, sem o `print`. As notas são idênticas, e um teste prova isso. Foi achado no e2e: uma rodada sem Chromium deixou um servidor de teste órfão, e a rodada seguinte testou contra ele. O e2e agora encerra o servidor mesmo quando o navegador não abre e falha logo se a porta já estiver ocupada.
- **Referência em vídeo MP4** (o que se baixa do YouTube ou do TikTok): o seletor de arquivo do site passa a mostrar `.mp4`, e só o áudio é usado. MP4/M4A com o índice ("moov") no fim do arquivo, comum em vídeo de celular, não eram lidos pela pipe do ffmpeg: agora vão por um arquivo temporário privado, apagado logo depois, com formato forçado e só o protocolo "file".
- **Limite de envio da referência corrigido**: a referência prometia até 40 MB, mas o limite geral de envio (`MAX_UPLOAD_BYTES`, 5 MB por padrão) recusava antes qualquer música maior, com "O conteúdo enviado é grande demais". Uma faixa de 9,5 MB era recusada. Só a rota de referência sobe para 40 MB; as outras continuam com o limite geral.
- Interface: o resumo da referência diz "separação por IA, Spleeter (voz, bateria, baixo, outros)". Nenhuma outra tela mudou.
- Benchmark realista com condição **D** (canto real a cappella) e testes novos em `tests/unit/test_spleeter.py`: leitor do checkpoint, convolução contra laço direto, convolução transposta pela propriedade de adjunta, reconstrução da STFT, regra de voz, escolha do separador e um teste com os pesos reais (pulado quando não estão instalados).

## Auditoria do pipeline de referência (sem mudança no produto)
- `docs/PIPELINE_AUDIT.md`: o que cada uma das 8 etapas extrai de verdade, o que não extrai e a tecnologia necessária, com licença conferida na fonte primária.
- Benchmark realista `backend/scripts/accuracy_realistic.py`: partituras com gabarito tocadas por instrumentos amostrados (FluidSynth + MuseScore General, só para teste), sem voz, com voz cantada e com fala. Resultados em `evidence/audit/`.
- Auditoria da geração `backend/scripts/audit_generation.py`: cópia do baixo (ataque + nota, trechos seguidos), coerência da melodia, loudness BS.1770 e true peak.

## Motor de referência: música inteira → quatro caixas (etapa "Professional Type Beat Engine")
- **Novo pacote `app/music/refengine`**:
  - separação trocável: DSP leve (padrão) ou Demucs opcional;
  - grade rítmica com tempos fortes e mapa de andamento;
  - bateria por NMF;
  - baixo e melodia por Basic Pitch (ONNX) ou pYIN;
  - acordes por Viterbi e tom por função harmônica;
  - estrutura por seções, com entradas e saídas;
  - timbre por papel.

  O resultado é um perfil versionado `fb.refprofile/1` da música inteira. Detalhes: `docs/REFERENCE_ENGINE.md`.
- **Geração a partir do perfil** (`reconstruct.py`):
  - quatro caixas com a forma da música, partes e marcadores;
  - groove medido, acordes e linha de baixo da referência, melodia nova com teto de semelhança;
  - instrumentos escolhidos por timbre e gênero;
  - modo "fiel" só com declaração de direitos.
- **Fluxo assíncrono**:
  - o envio exige confirmar a autorização;
  - a análise roda em segundo plano, com progresso real, nova tentativa, recuperação de travadas e cache por SHA-256;
  - o original é guardado, mas os stems nunca são gravados.

  Migração **0006**.
- **Interface** (sem redesenho, mesmos componentes):
  - caixa de autorização e progresso da análise;
  - resumo do perfil;
  - botão "Gerar quatro caixas desta referência";
  - escolha inspirado/fiel na geração;
  - Piano Roll que não some em músicas longas.
- **Memória (PC de 4 GB)**:
  - análise de 133 s caiu de 1,56 GB para cerca de 0,5 GB de pico. STFTs em blocos com resultado idêntico e separação DSP em trechos;
  - render de música inteira caiu de 3,7 GB para cerca de 1,4 GB (7 min). Reverb por blocos, cache de notas com teto e buffers liberados por faixa;
  - a caixa reconstruída fica limitada a 4 min (a análise continua inteira).
- **Correções**:
  - `parts` do documento aceitavam só até o compasso 63, e músicas inteiras falhavam;
  - violão e cavaquinho podiam sair com o mesmo timbre (parte dobrada);
  - vazamento do stem virava "melodia" de 4 notas;
  - Demucs não era determinístico (mesma música, seções diferentes);
  - `rq` faltava no `requirements.txt` (o modo de produção não importava);
  - build do Vite quebrava com um `postcss.config` de pasta acima;
  - teste de migração esperava uma tabela "media" inexistente;
  - **Basic Pitch "disponível" mas quebrando**: a checagem importava só o pacote raiz. Num venv novo do Python 3.12 (sem setuptools), a análise falhava depois em `pkg_resources`. Agora a checagem importa a cadeia inteira, registra o motivo no log e usa pYIN;
  - `scripts/verify_reference.py` não rodava no Windows (`resource`, caminho `C:\...:estilo`);
  - `ruff check app` (usado no `test.ps1` e no CI) falhava com 10 avisos antigos;
  - **celular**: com um Piano Roll largo aberto, a página inteira rolava 169 px para o lado em 390 px de largura. A coluna da sessão (`.session-body`) crescia até a largura do Piano Roll. Agora é `minmax(0, 1fr)`, e a rolagem fica só dentro do Piano Roll;
  - o painel da referência mostrava o nome técnico `dsp_fallback`. Agora mostra o rótulo em português;
  - o teste de ponta a ponta usava `waitForFunction`, que a CSP do próprio app bloqueia (sem `unsafe-eval`). Foi trocado por uma espera que consulta a página sem `eval`.
- **Teste de ponta a ponta** com verificações novas (85 no total):
  - as quatro caixas da referência saem no tom da referência;
  - a caixa da referência abre no Piano Roll com as notas desenhadas;
  - o método de separação aparece em português.
- **Basic Pitch na instalação padrão.** Medido com gabarito no modo DSP: acordes 0,84 contra 0,67 do pYIN, baixo 0,26 contra 0,02, e análise 2× mais rápida, com a mesma memória. Modelo ONNX de 230 KB, Apache-2.0. O `setup.ps1`, o Dockerfile e o CI instalam `basic-pitch` com `--no-deps`. O `requirements.txt` agora traz NumPy, SciPy, librosa, onnxruntime e `resampy` 0.4.3, que não usa o `pkg_resources`. A primeira tentativa fixava `setuptools==81.0.0`, mas o `pip-audit` acusou falhas nessa versão, e a fixação foi descartada. Só o Demucs/PyTorch ficou em `requirements-ml.txt`.
- **Novo `scripts/accuracy_reference.py`**: precisão contra gabarito em 10 músicas sintéticas (números em `docs/REFERENCE_ENGINE.md`).

## Skills do Claude para o motor musical (`.claude/skills/`)
- **Três skills novas**, com os fatos medidos neste projeto:
  - `audio-dsp-engineering`: memória, blocos, determinismo e ganho;
  - `reference-analysis`: separação de fontes, análise musical e MIDI, precisão e licenças;
  - `reference-beat-generation`: quatro caixas, originalidade e prova de influência.

  Cada caminho, função e comando citado foi conferido contra o código. O comando de precisão da skill foi executado e reproduziu a evidência gravada sem nenhuma diferença.
- **Antes de criar, procurei nas fontes oficiais**: skills da conta, diretório de plugins da Anthropic, registro de conectores e repositório anthropics/skills. Nada de áudio servia. Os plugins de áudio encontrados são serviços pagos de terceiros (enviam a música do usuário para fora) ou uma biblioteca JavaScript que o projeto não usa. Nada foi instalado.
- `studio-ui-design`: a descrição tinha "dois-pontos" fora de aspas, um YAML inválido que o claude.ai e a API de Skills recusam. O texto foi posto entre aspas, sem mudar nenhuma palavra.
- `scripts/fetch_test_references.py`: `--help` virava o nome da pasta de destino e baixava os áudios. Agora usa `argparse`.

## Planos e cobrança
- Cotas novas: **Starter 3 · Pro 5 · Studio 10 gerações/mês** (cada uma = 4 Beat Boxes); exportações Pro 30/Studio 80, stems 5/15, **IA 50/100** comandos; IA por texto no Pro, texto e voz no Studio.
- Nova cota **"novas versões de caixa"** (3/10/20) para que regenerar a caixa inteira não burle as gerações (decisão minha, a confirmar).
- Preço, cotas e recursos editáveis em Admin → Planos.

## Modo proprietário
- Um único e-mail (`OWNER_EMAIL`): administrador + plano interno ilimitado, decidido no servidor; `create-admin` só aceita esse e-mail e assume contas pré-cadastradas.

## Assistente de IA "Parceiro de Estúdio"
- Conversa por texto e voz, 16 ferramentas reais, **propor → autorizar → aplicar → desfazer**, cota por plano, histórico, LGPD; adaptadores Anthropic e OpenAI-compatível.

## Também nesta rodada (etapa anterior, agora entregue junto)
- Qualidade do áudio (graves, humanização, swing, viradas, trava de qualidade), regeneração de grupo e de caixa inteira, medidores reais do Mixer, Bancada de Combinação nova, logotipo, referência por arquivo com análise real, planos/pagamentos/webhook/reconciliação, painel admin, LGPD (exportar/excluir), minutas de Termos e Privacidade, comandos `create-admin`/`billing-reconcile`/`recover-stale-jobs`.

## Correções encontradas pelos testes
- Origem dos limites de projeto/armazenamento (plano quando ativo, configuração caso contrário); colisão de ciclo de créditos entre assinaturas; estorno sem carência; `create-admin` com import errado; teste do assistente descobriu o corte de 6 propostas antes da validação (agora válidas não perdem vaga para inválidas).

## Investigação da captura de falha antiga
`falha.png` vinha de uma execução anterior do E2E que acusou "erro de console" por causa dos 401 esperados da autenticação. O teste passou a separar 401/403 esperados de erros reais; o arquivo foi removido do pacote.
