# Motor de referência — música inteira → quatro Beat Boxes

Status (rótulos de `KNOWN_ISSUES.md`): **IMPLEMENTADO E TESTADO** com músicas sintéticas que têm gabarito, com um benchmark realista (instrumentos amostrados, fala e canto real) e com 4 músicas reais de licença Creative Commons, sem gabarito. A separação de voz (Spleeter) é o padrão desde a Fase 1 (`PIPELINE_AUDIT.md`). **Ninguém ouviu os resultados ainda**: qualidade musical profissional **não está comprovada** (veja "Limites").

## O que acontece quando o usuário envia uma música
1. **Envio** (`POST /api/v1/projects/<id>/references`, campo `authorized=true` obrigatório).
   - Sem a confirmação de autorização, a resposta é 422 `authorization_required`.
   - O FFmpeg decodifica o arquivo (WAV/MP3/M4A/OGG/FLAC, até 40 MB e 10 min).
   - O servidor guarda o **arquivo original** (`.bin`, privado) e uma prévia WAV para ouvir, e calcula o **SHA-256**.
   - Se o mesmo arquivo já foi analisado com a mesma versão de perfil, a análise é reaproveitada (cache).
   - Nada é baixado de YouTube ou de outras plataformas.
2. **Análise em segundo plano** (tarefa `reference_analysis` do `JobRunner`: thread em dev, RQ em produção).
   - O progresso e a etapa reais ficam no banco (`references.status/progress/stage`). O painel acompanha a cada 2 s.
   - Falha → `failed` com mensagem e botão "Tentar de novo" (`POST /references/<id>/retry`). Análise travada → `recover-stale-jobs`.
3. **Perfil** `fb.refprofile/1` (JSON versionado, música inteira) gravado em `references.analysis`.
4. **Geração**: `POST /projects/<id>/generations` com `reference_id`, `reference_mode` (`inspirado`|`fiel`), `rights_confirmed` e `style` (ou `auto`).
   - Saem **exatamente quatro caixas**, com consumo e estorno de crédito do plano como em qualquer geração.
   - Cada caixa é um documento `fb.beatbox/1` normal: Piano Roll, Mixer, efeitos, versões, bancada e exportações funcionam igual.
   - O áudio é renderizado das mesmas notas MIDI.

## Pipeline de análise (`backend/app/music/refengine/`)
| Etapa | Arquivo | Como | Fonte (stem) |
|---|---|---|---|
| Decodificação | `audio.py` | FFmpeg → estéreo 44,1 kHz; análise em 22,05 kHz | mix |
| Separação | `separation.py`, `spleeter.py` | **`auto` (padrão) = Spleeter 4 stems** (Deezer, MIT, rodando em NumPy): voz, bateria, baixo, outros. Sem os pesos instalados: `dsp` (HPSS + passa-baixas; **voz não separada**, com aviso). `demucs` (htdemucs) só por escolha explícita. Provedor trocável (`get_separator`) | mix |
| Grade rítmica | `rhythm.py` | fluxo espectral + `librosa.beat.beat_track`; BPM pela inclinação da regressão das batidas; fase do tempo 1 por bumbo/baixo/mudança de acorde; mapa de andamento por compasso; swing/divisão (semicolcheias × tercinas) | bateria + baixo + outros |
| Bateria | `drums.py` | NMF com moldes de bumbo/caixa/chimbal/percussão tirados da própria biblioteca; supressão de vazamento; chimbal aberto; quantização por compasso com desvio de groove por golpe | bateria |
| Baixo | `pitched.py` | Basic Pitch (ONNX, padrão) ou pYIN (reserva, bem mais fraca) → linha monofônica, notas, durações, travamento com o bumbo, síncope | baixo |
| Melodia / harmonia | `pitched.py` | Basic Pitch/pYIN: linha superior = melodia, resto = harmonia; contorno, densidade, extensão. Com o Spleeter, as notas saem da parte harmônica do **instrumental** (música − voz) e só valem nos compassos em que o stem "outros" do modelo tem ≥ −20 dB da música (mín. 2 compassos ou 5%); motivo medido em `TECHNICAL_DECISIONS.md` R11 | instrumental (Spleeter) ou outros (DSP/Demucs) |
| Voz | `pitched.py` | **só descritores**: compassos com voz = stem de voz ≥ −15 dB da música (piso −55 dBFS, mín. 2 compassos ou 5%), cobertura e nível. Sem separação: `present: null` (desconhecido). A voz **não é transcrita nem usada** | voz (Spleeter ou Demucs) |
| Harmonia | `harmony.py`, `analyze.harmony_reliability` | croma por batida + croma simbólico das notas transcritas; moldes de acordes + Viterbi; tom = Krumhansl + função dos acordes; loops de progressão, ritmo harmônico. **Os acordes só são registrados com instrumento harmônico medido**: "outros" presente em ≥ 25% dos compassos e a ≥ −20 dB da música. Sem isso, `harmony.reliable=false`, sem acordes nem loops, com aviso (motor `refengine-1.2`; `TECHNICAL_DECISIONS.md` R14) | baixo + outros |
| Estrutura | `structure.py` | novidade de Foote em unidades de 4 compassos; rótulos A/B/C; nomes (Intro/Verso/Pré-refrão/Refrão/Ponte/Break/Outro); entradas e saídas de cada stem; pausas | todos |
| Timbre | `timbre.py` | descritores por golpe (bateria) e por nota (harmônicos: inclinação, pares/ímpares, ataque, decaimento, sustentação) comparados com renders da biblioteca | cada stem |

Cada estimativa traz **confiança** e **fonte**. Instrumento "provável" é medida de timbre comparada com a biblioteca, **não identificação exata**.

## Perfil `fb.refprofile/1` (resumo)
`tempo` (bpm, confiança, alternativas, estável, variação %, mapa) · `meter` · `key` (tônica, modo, confiança, relativo, candidatos) · `sections` · `rhythm` (síncope, swing, divisão) · `grid` (compassos e início de cada um) · `drums` (resumo por peça, groove em ms por semicolcheia, viradas, repetição) · `bass` · `harmony` (acordes, loops, ritmo harmônico) · `melody` · `vocals` (só presença) · `instruments` (descritor de timbre por papel) · `arrangement` (seções, quem toca em cada compasso, entradas/saídas, pausas) · `production` (nível de cada stem, dinâmica) · `stems` (`stored: false`) · `engine` (separação, transcrição, tempos) · `warnings` · `suggestion`.
A transcrição nota a nota (`transcription`) é interna: o servidor a usa para gerar, mas a API **não a devolve**.

## Geração (`reconstruct.py`)
- **Lente do estilo**: os papéis medidos viram papéis do gênero. Exemplos: no pagode, bumbo → surdo, caixa → tantã e chimbal → pandeiro; no funk entra tamborzão. Os cinco estilos mantêm a sua linguagem.
- **Bateria**: padrão consolidado por seção (Jaccard), com groove medido aplicado nos inícios das notas.
- **Baixo**: a partir da linha transcrita. No modo inspirado, as notas que não são fundamental nem quinta ganham altura nova.
- **Harmonia**: os acordes da música, com vozes novas, no ritmo de ataque medido ou sustentados. A segunda camada do gênero (centrador do cavaquinho no pagode, teclado no sertanejo) entra sem dobrar o mesmo timbre. **Sem harmonia medida** (`harmony.reliable=false`), nenhuma camada de acordes é criada, a melodia nova segue a escala do tom e `meta.reference.harmony_measured` fica `false`. O baixo não muda.
- **Master**: compressor + limitador com teto de −2 dBTP e alvo de volume por estilo (funk e trap −9 LUFS), parando quando a redução média chega a 2,0 dB (`TECHNICAL_DECISIONS.md` R13).
- **Estilo sugerido**: além de andamento, síncope e graves, mede onde cai a caixa (no tempo 3 = meio-tempo de trap/drill; espalhada = funk). Acerto: 18 de 23 no conjunto de calibração (R15).
- **Melodia** (modo inspirado):
  - Mantém o mesmo ritmo e cria **alturas novas**, guiadas por escala, acorde e contorno.
  - Teto medido: coincidência de altura ≤ 30% e no máximo 4 intervalos iguais seguidos.
  - Sem melodia instrumental de verdade: gancho curto e espaçado. No modo fiel, nada é inventado.
- **Instrumentos**: escolhidos por distância de timbre mais afinidade com o gênero, nunca "todos". Kit e escolhas do usuário vêm primeiro, e samples próprios ganham desempate.
- **Quatro caixas**:
  1. fiel à referência;
  2. timbres e instrumentação;
  3. bateria e baixo variados;
  4. arranjo e produção (queda no pré-refrão, efeitos alternativos).

  Todas têm a forma da música (partes e marcadores), virada e final. Os `notes_hash` são sempre distintos.
- `meta.reference` em cada caixa: id, nome, modo, variação, versão do perfil, **similaridade medida**, transposição, BPM de origem e instrumentos escolhidos com distância.
- "Nova versão" de uma caixa gerada por referência refaz a partir do mesmo perfil. Se a referência foi excluída, volta ao gerador do estilo.

### Fidelidade × originalidade (decisão de produto)
- **Inspirado (padrão comercial)**: mesma identidade (BPM, groove, bateria, acordes, forma, densidade, timbres) com melodia nova. Nada da gravação é reaproveitado: nem samples, nem voz, nem stems.
- **Fiel**: exige declaração de direitos (`rights_confirmed=true`; sem ela, 422 `rights_required`; a data fica registrada).
  - Mantém as notas transcritas da melodia.
  - Mesmo assim, tudo é **ressintetizado** com os instrumentos da biblioteca.
  - Use só com música própria ou licenciada.
- **Risco remanescente**: a caixa 1 reproduz a grade de bateria e a forma da música. Padrão de bateria raramente é protegido, mas "arranjo substancialmente idêntico" é uma questão jurídica. **Decisão de advogado**, não de código.

## Separação, transcrição e licenças (pesquisa de 16/12/2026; não é parecer jurídico)
| Tecnologia | Versão usada | Código | Pesos/modelos | Uso aqui |
|---|---|---|---|---|
| librosa | 1.0.1 (a 1.1.0 exige Python 3.13) | ISC | não usa modelo treinado | **obrigatório** (batida, pYIN) |
| NumPy / SciPy | 2.5.5 / 1.18.1 | BSD | — | obrigatório |
| **Spleeter 4 stems** (Deezer) | pesos da release v1.4.0 (`4stems.tar.gz`, SHA-256 `3adb4a50…aa8`), convertidos para `.npz`; a rede roda em código próprio NumPy (`spleeter.py`) | MIT (o nosso port também) | **MIT**: "Spleeter source code and pre-trained models are available on github and distributed under a MIT license" (artigo JOSS 10.21105/joss.02154, da Deezer); treino em dados internos da Deezer, sem MUSDB. O aviso MIT é gravado ao lado dos pesos (`spleeter-LICENSE.txt`) | **padrão** (`auto`), baixado por `flask --app run prepare-models` |
| Demucs (htdemucs) | 4.0.1, só código-fonte no PyPI (repositório da Meta arquivado em 01/2025; fork `adefossez/demucs` 4.1.0 só com manutenção) | MIT | **licença "not clear"** segundo o próprio README; treinado com MUSDB18 (uso acadêmico); `htdemucs_6s` provavelmente NC | **opcional e desligado por padrão** (`SEPARATION_BACKEND=demucs`) |
| Basic Pitch (Spotify) | 0.4.0, modelo ONNX de 230 KB incluso | Apache-2.0 | Apache-2.0 (no mesmo repositório) | **padrão** (instalado pelo `setup.ps1`, Dockerfile e CI com `--no-deps` para não puxar TensorFlow; com `resampy` 0.4.3, que dispensa o `pkg_resources`; o `pip check` reclama da versão, e isso é esperado) |
| onnxruntime | 1.32.0 | MIT | — | padrão (roda o Basic Pitch) |
| Open-Unmix | não usado | MIT | `umxl` CC BY-NC-SA; `umxhq` treinado com MUSDB18 | descartado (pesos não comerciais, parado desde 04/2024) |
| BS-RoFormer / MDX (comunidade) | não usado | MIT | **nenhuma licença explícita encontrada** | descartado por ora |
| Dettato | não usado | Apache-2.0 | Apache-2.0, mas o modelo de bateria e o agrupador foram treinados com dados NC; beta com 1 mês | avaliar no futuro com GPU |
| madmom | não usado | BSD | modelos CC BY-NC-SA; não instala em Python ≥ 3.10 | descartado |
| aubio | não usado | GPL-3.0 | — | descartado (sem release desde 2019) |
| FluidSynth + SoundFonts | não usado nesta etapa | LGPL-2.1 | FluidR3_GM / MuseScore_General (MIT), GeneralUser GS (uso comercial explícito) | **caminho recomendado para timbres melhores** (próxima etapa) |
| MusicGen | não usado | MIT | **CC-BY-NC 4.0** | proibido (não comercial) |
| APIs pagas (LALAL.AI, AudioShake, Music.AI) | não usado | — | — | preços e termos **não verificados** (páginas bloqueadas na pesquisa) |

**Decisão pendente (sua, com advogado):** ligar o Demucs em produção. Sem ele, a separação é o Spleeter (licença clara): separa a voz, mas ~3 dB pior que o Demucs e com mais voz vazando para a melodia (números em `PIPELINE_AUDIT.md`). Se os pesos do Spleeter não estiverem instalados, a análise cai no método leve e o perfil avisa que a voz não foi separada.

## Precisão medida (16/12/2026)
**Com gabarito** (`scripts/accuracy_reference.py`): 10 músicas sintéticas, 2 por estilo, tons maiores e menores, 16 compassos. Todas passam pelo caminho completo do produto (mix → separação → análise). O timbre é o dos instrumentos do próprio motor, então isto mede a análise num caso controlado, **não** em gravações reais.

| Configuração | BPM ±1% | 1º tempo ±50 ms | Tom exato | Tom exato ou relativo | Raiz dos acordes | Notas do baixo | F1 bumbo / caixa / chimbal | Análise por música |
|---|---|---|---|---|---|---|---|---|
| **Spleeter + Basic Pitch (padrão)** | 10/10 | 8/10 | 8/10 | 10/10 | 0,94 (mín. 0,75) | 0,33 | 0,96 / 0,70 / 0,75 | 10,3 s |
| DSP + Basic Pitch (sem os pesos do Spleeter) | 10/10 | 9/10 | 6/10 | 9/10 | 0,84 (mín. 0,06) | 0,26 | 0,93 / 0,62 / 0,70 | 2,8 s |
| DSP + pYIN (reserva, se o Basic Pitch não carregar) | 10/10 | 9/10 | 7/10 | 8/10 | 0,67 (mín. 0,13) | **0,02** | 0,93 / 0,62 / 0,70 | 6,5 s |
| Demucs + Basic Pitch (opcional, 8 GB+) | 10/10 | 9/10 | 9/10 | 10/10 | 0,96 (mín. 0,88) | 0,59 | 0,97 / 0,76 / 0,75 | 27,4 s |

Arquivos: `evidence/reference_accuracy_*.json`.

**Benchmark realista** (`scripts/accuracy_realistic.py`, instrumentos amostrados via FluidSynth, sem e com voz: tabela completa em `PIPELINE_AUDIT.md`, seção "Fase 1"). Spleeter (padrão) contra DSP:
- melodia F1 igual sem voz (0,57); com fala, 0,53 contra 0,46; com canto real, 0,52 contra 0,43;
- notas falsas de melodia trazidas por canto real: 50 de 555 contra 299 de 823;
- BPM com fala 9/10 contra 6/10; acordes com fala 0,84 contra 0,76;
- baixo 0,64 contra 0,59; caixa 0,50 contra 0,41;
- **pior** no bumbo (0,82 contra 0,86) e na raiz do acorde sem voz (0,88 contra 0,90).

Os números do benchmark realista são **piores** que os da tabela acima, que usa os timbres do próprio motor: use os dois.
- No modo DSP, os erros de tom são quase todos **o relativo** (Lá menor lido como Dó maior): as mesmas notas, com o centro tonal trocado.
- Um pagode (Ré maior) teve a **grade de tempo deslocada** nos três modos. Com DSP, o deslocamento foi de meio tempo: os acordes erram e o groove da caixa 1 sai deslocado.
- O baixo é o ponto fraco: com DSP, o grave do bumbo e do surdo vaza para o stem do baixo. Isolado, o pYIN acerta o 808.

**Músicas reais** (4 Creative Commons, `evidence/reference*/report.json`): sem gabarito público, só consistência entre os modos.
- Andamento igual nos três separadores (diferença ≤ 0,2 BPM).
- Tom igual em 3 de 4. No trecho de 10 s com voz, o Demucs dá Lá# maior (confiança 0,36), e o DSP e o Spleeter dão Fá maior: ambíguo.
- Voz (Spleeter): ausente nos dois instrumentais; presente em 79% dos compassos da faixa cantada.
- Melodia em "Choice" (só bateria e baixo): ausente com o Spleeter. Com o DSP, aparece "presente" (vazamento).
- O estilo sugerido para "Choice" muda com o separador.

## Infraestrutura e custo
- **PC de desenvolvimento com 4 GB**: `SEPARATION_BACKEND=auto` (Spleeter, padrão) + Basic Pitch. Medido (Linux, 4 núcleos livres) numa música de 10 min: análise completa em **148 s** (separação 112 s) e pico de **1,26 GB**; com o método leve, 60 s e 1,11 GB. O app usa `ANALYSIS_THREADS=2` por padrão: **161 s** (separação 119 s) e pico de **1,27 GB**. Não instale `requirements-ml.txt` (PyTorch/Demucs).
- **Produção**: workers RQ separados para a fila de análise, com o timeout `REFERENCE_JOB_TIMEOUT`.
  - Em CPU, o Demucs ocupa um núcleo por vários segundos por minuto de música e tem semáforo de 1 modelo por processo.
  - Um worker com GPU (CUDA) usa `DEMUCS_DEVICE=cuda` sem mudança de código. Basta apontar a mesma fila Redis.
- **Provedor hospedado**: a interface `Separator` (`separate(stereo, progress) -> Stems`) aceita um adaptador HTTP. **Não implementado**: falta escolher o serviço e ter credenciais e termos comerciais.
- **Cache** por SHA-256 + versão do perfil. Arquivos temporários do Basic Pitch são apagados. Stems **nunca são gravados**.
- **Concorrência**: `MAX_ACTIVE_GENERATIONS` vale para as gerações; a análise roda um modelo pesado por processo.
- **Tempos e memória medidos**: `evidence/reference/report.json` e `evidence/reference_dsp/report.json` (tabela em `docs/TEST_REPORT.md`).

## Como verificar você mesmo
```powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -q tests\unit\test_reference_engine.py tests\unit\test_reference.py
# com músicas SUAS (ou com autorização), gera 4 MP3 por música + report.json:
.\.venv\Scripts\python.exe scripts\verify_reference.py --out ..\evidence\minhas --separator dsp --ref "C:\musicas\minha.wav:auto"
```
As músicas Creative Commons usadas nos testes **não estão no ZIP** (licenças com atribuição e, uma delas, não comercial). Veja `evidence/reference/SOURCES.md` para baixar e conferir os hashes.

## Limites (honestos)
- **Timbre**: os instrumentos embutidos são **sintetizados**. Esse é o teto de qualidade sonora hoje. A próxima melhoria de maior impacto é renderizar com SoundFonts comerciais (FluidSynth) ou samples do próprio usuário (já suportados).
- **Precisão em músicas reais sem gabarito**: BPM e tom foram conferidos só por consistência (veja "Precisão medida"). Baixo e tom relativo são os pontos fracos no modo DSP.
- **Voz**: o Spleeter separa canto e fala (voz SDR 16,8 dB com canto real), mas ~3 dB abaixo do Demucs. Coro sintético ou voz de timbre instrumental **não é reconhecido** como voz. Com canto real, ~9% das notas de melodia ainda vêm da voz.
- **Instrumentos**: o sistema **não dá nome** ao instrumento da gravação ("banjo", "sax"). Ele mede o timbre de cada parte e escolhe o mais parecido da biblioteca. Em música acústica, sem bateria eletrônica, a transcrição de bateria pode achar golpes que vêm de vazamento.
- **Duração das caixas**: no máximo 160 compassos e 4 minutos (240 s), para caber na memória do render. Numa música mais longa, as caixas cobrem só o começo, até esse limite.
- **Gêneros**: a referência é sempre traduzida para um dos 5 estilos. Uma música de outro gênero vira "o estilo mais próximo" (ranking em `style_suggestions`).
- **Harmonia**: o timbre de pads sustentados às vezes é confundido com piano. Acordes com extensões (9ª, 11ª, 13ª) viram a tríade ou tétrade mais próxima.
- **Estrutura**: as seções são estimadas em blocos de 4 compassos. Estrutura irregular (frases de 6 compassos, mudanças de compasso) não é modelada. O compasso é sempre 4/4.
- **Ninguém ouviu** os resultados. A avaliação de produtores musicais é sua: as MP3 estão em `evidence/reference/`.
