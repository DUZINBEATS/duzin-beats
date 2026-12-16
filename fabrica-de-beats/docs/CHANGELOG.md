# O que mudou nesta etapa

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
