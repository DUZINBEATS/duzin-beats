---
name: reference-analysis
description: Análise da música de referência na Fábrica de Beats (pacote backend/app/music/refengine) — separação de fontes (DSP leve ou Demucs), batida e andamento, bateria, transcrição de notas para MIDI (Basic Pitch ONNX ou pYIN), acordes e tom, estrutura, timbre e o perfil versionado fb.refprofile/1. Use sempre que mexer nesses módulos, trocar ou adicionar separador ou transcritor (inclusive APIs pagas de stems), avaliar se a análise acertou BPM, tom ou acordes, ou investigar memória e tempo da análise — mesmo que o pedido diga só "o tom saiu errado", "quero separar a voz" ou "melhora a detecção".
---

# Análise da referência (separação, análise musical e MIDI)

O usuário envia uma música e o sistema analisa a **música inteira** para gerar quatro caixas. Uma análise errada contamina as quatro. Por isso, toda mudança aqui é medida contra gabarito antes de entrar.

## Fluxo
1. `services/reference.py`:
   - exige a confirmação de autorização;
   - guarda o original;
   - reaproveita a análise pronta pelo SHA-256;
   - põe na fila a tarefa `reference_analysis` (`JobRunner`: inline, thread ou RQ).
2. `refengine/audio.py`: `decode_stereo` via ffmpeg. Limites de 40 MB e 600 s (`reference_io.py`).
3. `separation.get_separator` produz os `Stems`: drums, bass, other e, só no Demucs, vocals.
4. `rhythm.track`: grade, BPM e primeiro tempo.
5. `drums.transcribe`: NMF com modelos de bumbo, caixa, chimbal e percussão.
6. `pitched.bass_line` e `melodic_layers`: transcrição de notas.
7. `harmony`: chroma do áudio mais chroma das notas, acordes por Viterbi e `key_from_chords`.
8. `structure.segment`: novidade de Foote em blocos de 4 compassos.
9. `timbre`: descritores por papel.
10. `analyze.analyze_stereo` monta o perfil `fb.refprofile/1` (`PROFILE_VERSION`, `ENGINE_VERSION`), com confiança e stem de origem em cada estimativa.

`public_view` tira a transcrição do que vai ao navegador. Mudou o formato do perfil? Suba a versão. O perfil é guardado e reaproveitado.

## Separação de fontes
- **Serve só para analisar.** Os stems ficam em memória: nunca são gravados nem entram no áudio gerado. A caixa não pode conter a gravação de terceiros.
- **`SEPARATION_BACKEND=dsp` (padrão).**
  - HPSS em trechos de 30 s com 2 s de sobreposição; o nome técnico é `dsp_fallback`.
  - Não separa a voz e é leve.
  - Ponto fraco conhecido: bumbo e surdo vazam para o stem de baixo.
- **`demucs` (opcional).**
  - Instalação por `requirements-ml.txt`. Usa o modelo htdemucs com `shifts=0`, para a mesma música dar o mesmo perfil.
  - Trechos de 40 s, um por processo de cada vez (`_RUN_LOCK`). O `verify_reference.py` inteiro chegou a 1527 MB de pico com Demucs, contra 976 MB no modo DSP. É para máquinas com 8 GB ou mais, não para o PC de 4 GB.
  - O código é MIT, mas **a licença dos pesos não é clara para uso comercial**. Por isso fica desligado por padrão. Ligar só por decisão do proprietário, registrada em `docs/TECHNICAL_DECISIONS.md`.
- **Separador novo.**
  - Implemente o `Protocol` `Separator`: `separate(stereo, progress) -> Stems`. Registre em `get_separator`.
  - O nome segue o formato `tipo:modelo`. O rótulo em português vem por prefixo em `frontend/src/features/studio/ReferencePanel.tsx`.
- **API hospedada de stems** (AudioPod, vidIQ e semelhantes) envia a música do usuário a terceiros e cobra por uso. Só com decisão explícita do proprietário, termos e LGPD revisados e chave em variável de ambiente. Até lá, o status é DEPENDENTE DE SERVIÇO EXTERNO. Nunca simule o resultado.

## Transcrição e MIDI
- **`TRANSCRIPTION_BACKEND=auto`:** usa Basic Pitch se `basic_pitch_available()`, senão pYIN.
  - O Basic Pitch roda em ONNX, com modelo de 230 KB, código e modelo Apache-2.0.
  - A checagem importa a cadeia inteira e registra no log o motivo de uma falha.
- **Instalação do Basic Pitch** (já está em `setup.ps1`, no Dockerfile e no CI):
  - `pip install --no-deps basic-pitch==0.4.0`. As dependências declaradas puxariam o TensorFlow.
  - `resampy==0.4.3`. A versão 0.4.2 importa `pkg_resources`, que não existe num venv novo do Python 3.12.
  - `pip check` reclama de `resampy<0.4.3`: é esperado.
  - Confira com `flask --app run prepare-models`.
- **Notas no documento `fb.beatbox/1`:** `{s, d, p, v}`, com início e duração em tempos (beats), `p` = número MIDI e `v` = intensidade.
- **Bateria:** usa o mapa General MIDI (`GM_DRUM`): bumbo 36, caixa 38, palma 39, chimbal 42, chimbal aberto 46.
- **Exportação:** `export.to_midi_bytes`, com PPQ 480.

## Precisão medida (16/12/2026)
Medida com `scripts/accuracy_reference.py`: 10 músicas sintéticas com gabarito, mixagem → separação → análise. Fonte: `docs/REFERENCE_ENGINE.md` e `evidence/reference_accuracy_*.json`; se divergirem desta tabela, valem eles.

| Configuração | Tom exato / com relativo | Fundamental do acorde (média / mínimo) | Notas do baixo | F1 bumbo / caixa / chimbal | Tempo |
|---|---|---|---|---|---|
| DSP + Basic Pitch (padrão) | 6 / 9 de 10 | 0,84 / 0,06 | 0,26 | 0,93 / 0,62 / 0,70 | 2,8 s |
| DSP + pYIN | 7 / 8 de 10 | 0,67 / 0,13 | 0,02 | igual | 6,5 s |
| Demucs + Basic Pitch | 9 / 10 de 10 | 0,96 / 0,88 | 0,59 | 0,97 / 0,76 / 0,75 | 27,4 s |

Em todas as configurações, o BPM acertou 10 de 10 (±1%) e o primeiro tempo 9 de 10 (±50 ms).

**Atenção: a tabela acima é otimista.** As músicas daquele benchmark são tocadas pelos mesmos sintetizadores que servem de molde para a análise. O benchmark realista (`scripts/accuracy_realistic.py`, instrumentos amostrados via FluidSynth + MuseScore General, com e sem voz) dá números piores e mais honestos:

| Separação | Baixo F1 | Caixa F1 | Chimbal F1 (com fala) | Acordes (com fala) | Notas de "melodia" que são voz |
|---|---|---|---|---|---|
| DSP | 0,59 | 0,41 | 0,34 | 0,76 | 14% |
| Demucs | 0,79 | 0,43 | 0,77 | 0,99 | 0,6% |

Detalhes e limites em `docs/PIPELINE_AUDIT.md` e `evidence/audit/`. Use esse benchmark como referência de antes e depois em qualquer mudança de análise.

Pontos fracos conhecidos, onde vale investir:
- no modo DSP, o tom é confundido com o relativo;
- num pagode, a grade saiu deslocada 2,5 tempos (o Demucs também erra essa música);
- o baixo erra no modo DSP, por causa do vazamento do bumbo;
- a caixa tem F1 baixo;
- o instrumento não é nomeado: há só descritores de timbre;
- com Demucs, o lead de música instrumental vaza para o stem de voz e o motor relata "voz presente" (3/5 no benchmark realista);
- a melodia é a "nota mais aguda de cada ataque": em arranjo denso (pagode) o F1 fica em 0,11–0,20.

## Como mudar sem regredir
1. Antes e depois, com a mesma configuração (rode dentro de `backend/`, com o venv ativo):
   - `python scripts/accuracy_reference.py --out antes.json --separator dsp --transcriber auto`;
   - repita com `--out depois.json` e compare métrica por métrica.

   Passe sempre `--transcriber auto`: o padrão do script é `pyin`, que não é o padrão do app.

   Mudança que piora uma métrica sem ganho maior em outra não entra.
2. Áudio real:
   - `scripts/fetch_test_references.py` baixa as músicas de teste e confere o SHA-256;
   - depois rode `scripts/verify_reference.py --ref arquivo[:estilo] --out pasta`.

   Duas dessas músicas são CC BY-NC: **não** faça commit de MP3 derivado delas (veja `evidence/reference/SOURCES.md`).
3. Testes: `python -m pytest tests/unit/test_reference_engine.py tests/unit/test_reference.py -q`.
4. Registre os números novos em `docs/REFERENCE_ENGINE.md` e, se mudar um padrão, em `docs/TECHNICAL_DECISIONS.md`.

## Documentação
Pelo Context7: librosa (`/websites/librosa_doc`), Basic Pitch (`/spotify/basic-pitch`), Demucs (`/adefossez/demucs`). Para métodos novos de análise de música (MIR) sem fonte clara, pesquise antes (skill `deep-research`) e cite a fonte no código ou no doc.
