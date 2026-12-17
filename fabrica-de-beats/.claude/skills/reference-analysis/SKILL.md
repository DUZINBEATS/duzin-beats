---
name: reference-analysis
description: Análise da música de referência na Fábrica de Beats (pacote backend/app/music/refengine) — separação de fontes (Spleeter 4 stems em NumPy, DSP leve ou Demucs), detecção de voz, batida e andamento, bateria, transcrição de notas para MIDI (Basic Pitch ONNX ou pYIN), acordes e tom, estrutura, timbre e o perfil versionado fb.refprofile/1. Use sempre que mexer nesses módulos, trocar ou adicionar separador ou transcritor (inclusive APIs pagas de stems), avaliar se a análise acertou BPM, tom ou acordes, ou investigar memória e tempo da análise — mesmo que o pedido diga só "o tom saiu errado", "quero separar a voz" ou "melhora a detecção".
---

# Análise da referência (separação, análise musical e MIDI)

O usuário envia uma música e o sistema analisa a **música inteira** para gerar quatro caixas. Uma análise errada contamina as quatro. Por isso, toda mudança aqui é medida contra gabarito antes de entrar.

## Fluxo
1. `services/reference.py`:
   - exige a confirmação de autorização;
   - guarda o original;
   - reaproveita a análise pronta pelo SHA-256;
   - põe na fila a tarefa `reference_analysis` (`JobRunner`: inline, thread ou RQ).
2. `refengine/audio.py`: `decode_stereo` via ffmpeg. Limites de 40 MB e 600 s (`reference_io.py`); a rota de envio sobe o limite da requisição só para ela (`request.max_content_length`), senão o `MAX_UPLOAD_BYTES` geral (5 MB) recusa a música. MP4/M4A (inclusive vídeo) vão por arquivo temporário (`ffmpeg_input`): pela pipe, o ffmpeg não lê o índice "moov" quando ele está no fim.
3. `separation.get_separator` produz os `Stems`: drums, bass, other, vocals (Spleeter/Demucs; `None` no DSP) e `melodic` (de onde saem as notas de melodia e harmonia).
4. `rhythm.track`: grade, BPM e primeiro tempo.
5. `drums.transcribe`: NMF com modelos de bumbo, caixa, chimbal e percussão.
6. `pitched.bass_line`, `melodic_layers` (com a regra de presença por compasso) e `vocal_profile`: transcrição de notas e voz presente.
7. `harmony`: chroma do áudio mais chroma das notas, acordes por Viterbi e `key_from_chords`. Depois, `analyze.harmony_reliability` decide se os acordes são fato: exige o stem "outros" presente (≥ −20 dB da música) em pelo menos 25% dos compassos e, na música inteira, ≥ −20 dB. Sem isso (`harmony.reliable: false`, com motivo e evidência): `harmony.chords`, `loops` e `harmonic_rhythm_beats` ficam vazios, `instruments.harmony` some, sai um aviso e `transcription.bar_chords` fica só como leitura do baixo (o gerador usa para o baixo, nunca como acorde). Motivo, medido no funk real "300 no 7": "outros" a −25,8 dB, presente em 13 de 104 compassos, 168 "acordes" trocando em 82 compassos — eram as notas do 808 com maior/menor chutado. Não baixe os limiares para "recuperar" acordes sem medir em música real.
8. `structure.segment`: novidade de Foote em blocos de 4 compassos.
9. `timbre`: descritores por papel.
10. `analyze.analyze_stereo` monta o perfil `fb.refprofile/1` (`PROFILE_VERSION`, `ENGINE_VERSION`), com confiança e stem de origem em cada estimativa.

`public_view` tira a transcrição do que vai ao navegador. Mudou o formato do perfil? Suba `PROFILE_VERSION`. Mudou o resultado da análise (separador, regras, transcrição)? Suba `ENGINE_VERSION`: o cache só reaproveita uma análise com o mesmo formato, a mesma versão do motor e o mesmo separador (`ReferenceService._reusable`).

## Separação de fontes
- **Serve só para analisar.** Os stems ficam em memória: nunca são gravados nem entram no áudio gerado. A caixa não pode conter a gravação de terceiros.
- **`SEPARATION_BACKEND=auto` (padrão) = Spleeter 4 stems** (`spleeter.py`, `SpleeterSeparator`).
  - Código e pesos MIT (Deezer). O pacote oficial exige TensorFlow e Python < 3.12, por isso a U-Net roda em NumPy, com pesos lidos do checkpoint oficial sem TensorFlow e gravados em `.npz`.
  - `flask --app run prepare-models` baixa 146 MB uma vez (SHA-256 fixo) para `MODELS_DIR` (padrão `storage/models`, fora do Git) e grava a licença ao lado.
  - Sem os pesos, o `auto` cai no DSP com o aviso `DSP_NO_WEIGHTS`. `SEPARATION_BACKEND=spleeter` exige os pesos.
  - Roda em fluxo, um bloco de ~12 s por vez, sob `_RUN_LOCK`, com `threadpool_limits(ANALYSIS_THREADS)`.
  - **Melodia e harmonia não saem do "outros" do modelo**: saem da parte harmônica (HPSS > 180 Hz) de "música − voz" (`Stems.melodic`). O "outros" do modelo perdia notas do lead (F1 0,48 contra 0,61). O "outros" do modelo continua na grade, no croma, na estrutura, no timbre e na **presença por compasso** (`gate_other`, ≥ −20 dB da música).
  - Qualidade medida (SDR, 5 músicas, FluidSynth): instrumental sem voz 31 dB; canto real: voz 16,8 dB e instrumental 16,9 dB (Demucs: 19,7 / 19,6); fala 13,5 dB. **Ponto cego**: timbre de coro sintético ("Voice Oohs") não é reconhecido como voz (1,3 dB).
- **Voz presente** (`vocal_profile`): compasso com voz = stem de voz ≥ −15 dB da música e ≥ −55 dBFS; presente com ≥ max(2, 5%) compassos. Sem stem de voz: `present: None` (desconhecido), nunca `False`.
- **`dsp`** (sem modelo).
  - HPSS em trechos de 30 s com 2 s de sobreposição (`hpss_chunked`); o nome técnico é `dsp_fallback`.
  - Não separa a voz e é leve. Sem regra de presença da melodia: não há como separar vazamento de instrumento.
  - Ponto fraco conhecido: bumbo e surdo vazam para o stem de baixo.
- **`demucs` (opcional).**
  - Instalação por `requirements-ml.txt`. Usa o modelo htdemucs com `shifts=0`, para a mesma música dar o mesmo perfil.
  - Trechos de 40 s, um por processo de cada vez (`_RUN_LOCK`). O `verify_reference.py` inteiro chegou a 1527 MB de pico com Demucs, contra 976 MB no modo DSP. É para máquinas com 8 GB ou mais, não para o PC de 4 GB.
  - Nunca é escolhido pelo `auto`. Não usa o sinal `melodic` nem a regra de presença da melodia (não medidos com ele).
  - O código é MIT, mas **a licença dos pesos não é clara para uso comercial**. Por isso fica desligado por padrão. Ligar só por decisão do proprietário, registrada em `docs/TECHNICAL_DECISIONS.md`.
- **Separador novo.**
  - Implemente o `Protocol` `Separator`: `name`, `method` (igual ao `Stems.method`; o cache compara os dois) e `separate(stereo, progress) -> Stems`. Registre em `get_separator`.
  - Meça antes de virar padrão: SDR (voz e instrumental) e o benchmark realista com as condições A–D (abaixo).
  - O nome segue o formato `tipo:modelo`. O rótulo em português vem por prefixo em `frontend/src/features/studio/ReferencePanel.tsx`.
- **API hospedada de stems** (AudioPod, vidIQ e semelhantes) envia a música do usuário a terceiros e cobra por uso. Só com decisão explícita do proprietário, termos e LGPD revisados e chave em variável de ambiente. Até lá, o status é DEPENDENTE DE SERVIÇO EXTERNO. Nunca simule o resultado.

## Transcrição e MIDI
- **`TRANSCRIPTION_BACKEND=auto`:** usa Basic Pitch se `basic_pitch_available()`, senão pYIN.
  - O Basic Pitch roda em ONNX, com modelo de 230 KB, código e modelo Apache-2.0.
  - A checagem importa a cadeia inteira e registra no log o motivo de uma falha.
  - **Não chame `basic_pitch.inference.predict()`.** Ela faz um `print()`, e num processo com o stdout fechado isso levanta `BrokenPipeError` e derruba a análise. `BasicPitchTranscriber` chama `run_inference` e `note_creation.model_output_to_notes`. O teste `TranscriberRobustnessTests` prova que o resultado é idêntico.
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
| Spleeter + Basic Pitch (padrão) | 8 / 10 de 10 | 0,94 / 0,75 | 0,33 | 0,96 / 0,70 / 0,75 | 10,3 s |
| DSP + Basic Pitch (sem pesos) | 6 / 9 de 10 | 0,84 / 0,06 | 0,26 | 0,93 / 0,62 / 0,70 | 2,8 s |
| DSP + pYIN | 7 / 8 de 10 | 0,67 / 0,13 | 0,02 | igual | 6,5 s |
| Demucs + Basic Pitch | 9 / 10 de 10 | 0,96 / 0,88 | 0,59 | 0,97 / 0,76 / 0,75 | 27,4 s |

Em todas as configurações, o BPM acertou 10 de 10 (±1%). O primeiro tempo acertou 9 de 10 (±50 ms); com o Spleeter, 8 de 10.

**Atenção: a tabela acima é otimista.** As músicas daquele benchmark são tocadas pelos mesmos sintetizadores que servem de molde para a análise. O benchmark realista (`scripts/accuracy_realistic.py`, instrumentos amostrados via FluidSynth + MuseScore General, com e sem voz) dá números piores e mais honestos:

| Separação | Baixo F1 | Caixa F1 | Chimbal F1 (com fala) | Acordes (com fala) | Melodia F1 sem voz / canto real | Notas falsas de melodia por canto real (D − A) | Coro sintético na melodia (B) |
|---|---|---|---|---|---|---|---|
| Spleeter (padrão) | 0,64 | 0,50 | 0,69 | 0,84 | 0,57 / 0,52 | 50 de 555 | 10,6% |
| DSP | 0,59 | 0,41 | 0,34 | 0,76 | 0,57 / 0,43 | 299 de 823 | 13,4% |
| Demucs (5 músicas) | 0,79 | 0,43 | 0,77 | 0,99 | 0,49 / 0,49 | 16 de 215 | 0,6% |

Detalhes e limites em `docs/PIPELINE_AUDIT.md` (seção "Fase 1") e `evidence/audit/`. O falso "voz presente" (3/5 instrumentais com Demucs) foi corrigido na Fase 1: 0/10 com Spleeter, 0/5 com Demucs. Use esse benchmark como referência de antes e depois em qualquer mudança de análise.

Pontos fracos conhecidos, onde vale investir:
- no modo DSP, o tom é confundido com o relativo;
- num pagode, a grade saiu deslocada 2,5 tempos (o Demucs também erra essa música);
- o baixo erra no modo DSP, por causa do vazamento do bumbo;
- a caixa tem F1 baixo;
- o instrumento não é nomeado: há só descritores de timbre;
- o Spleeter não reconhece coro sintético ("Voice Oohs") como voz, e com canto real ~9% das notas de melodia ainda vêm da voz;
- com o Spleeter, o bumbo cai de 0,86 para 0,82 em relação ao DSP (num pagode, o surdo: 0,49 → 0,29);
- a regra de "melodia presente" (−20 dB) está perto da borda numa faixa real de bateria e baixo;
- a melodia é a "nota mais aguda de cada ataque": em arranjo denso (pagode) o F1 fica em 0,11–0,20.

## Como mudar sem regredir
1. Antes e depois, com a mesma configuração (rode dentro de `backend/`, com o venv ativo):
   - `python scripts/accuracy_reference.py --out antes.json --separator spleeter --transcriber auto` (e `--separator dsp` para o caso sem pesos);
   - `python scripts/accuracy_realistic.py ... --separator spleeter --conds ABCD --sing voz1.wav,voz2.wav` (comandos completos em `docs/PIPELINE_AUDIT.md`);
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
