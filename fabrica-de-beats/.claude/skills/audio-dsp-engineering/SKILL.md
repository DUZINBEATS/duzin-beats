---
name: audio-dsp-engineering
description: Engenharia de áudio e DSP do motor da Fábrica de Beats (NumPy/SciPy puro, sem bibliotecas pesadas) — síntese de instrumentos, efeitos, mixagem, master, render de música inteira, reamostragem, STFT, exportação WAV/MP3/MIDI e o orçamento de memória para um PC de 4 GB. Use sempre que for criar ou alterar código em backend/app/music/dsp, render.py, instruments/, export.py ou refengine/audio.py; quando o áudio sair estourado, com clique, mudo, lento ou gastando muita memória; ou quando alguém sugerir trocar o motor por outra biblioteca de áudio — mesmo que o pedido não diga "DSP".
---

# Engenharia de áudio e DSP

O motor é NumPy/SciPy puro e precisa rodar num PC Windows de 4 GB. Já houve duas regressões reais de memória:
- o render de uma música de 7 min chegou a 3,7 GB (hoje cerca de 1,4 GB);
- a análise de 133 s chegou a 1,56 GB (hoje cerca de 0,5 GB).

Esta skill diz como escrever código de áudio sem repetir esses erros. Para **provar** que o áudio ficou bom (medições, evidências, determinismo), use `beat-engine-verification`.

## Mapa (backend/app/music)
- `render.py`:
  - `render_document(doc, catalog, RenderOptions)`, a 44,1 kHz, devolve `float32` estéreo;
  - sem limitador no master, o ganho final só **reduz** até `SAFE_PEAK = 0.98`;
  - com o efeito `limiter` no master (padrão das caixas geradas), `dsp/loudness.finalize_master` leva a mix ao LUFS alvo do estilo (BS.1770-4) sob teto de pico real de −2 dBTP (`MASTER_CEILING_DBTP`) e grava as medições em `RenderResult.master`; os stems saem sem o master;
  - o limitador para antes do alvo se a redução de ganho MÉDIA passar de `MAX_MEAN_GR_DB` (2,0 dB) ou o ganho passar de `max_gain_db`, e diz isso em `limited_by`;
  - cache de notas renderizadas com teto `CACHE_MAX_BYTES` (128 MiB);
  - cada faixa é liberada (`del`) antes da próxima;
  - `fold_tail` dobra a cauda no início para o loop ficar contínuo.
- `dsp/effects.py`:
  - `apply_chain`, com filtros biquad (`biquad` e `run_biquad`);
  - compressor por blocos de 32 amostras;
  - reverb por convolução **em blocos** (`_convolve`, blocos de 2^18 amostras);
  - delay, saturação e estéreo.
- `instruments/synth.py`:
  - osciladores por tabela com limitação de banda (`_osc`), para não ter aliasing;
  - envelope ADSR e fade-out de 6 ms, para não ter clique.
- `instruments/sampler.py`: WAV do usuário, com limites de 20 MB, 12 s (one-shot) ou 30 s (melódico) e 8 a 192 kHz.
- `export.py`:
  - WAV de 16 bits com dither (stems em 24 bits);
  - MP3 via ffmpeg (192 kbps);
  - MIDI com `to_midi_bytes`: PPQ 480, bateria no canal 10 com `GM_DRUM` e programas em `GM_PROGRAM`.
- `refengine/audio.py`:
  - decodifica com ffmpeg sem shell (só pipe, com tempo e duração limitados);
  - separação em 44,1 kHz estéreo (`SEP_SR`), análise em 22,05 kHz (`SR`);
  - `stft_mag_blocks`: STFT em blocos, com resultado idêntico ao STFT inteiro.

## Regras (e o porquê)
1. **Tudo que cresce com a duração roda em blocos:** STFT, convolução, separação. Uma matriz inteira de uma música de 10 min estoura 4 GB. Reaproveite `stft_mag_blocks` e `_convolve` em vez de chamar `np.fft`/`signal.stft` na música toda.
2. **Buffers de áudio em `float32`; libere o que não usa mais** dentro de laços por faixa ou por trecho. `float64` dobra a memória sem ganho audível.
3. **Determinismo:** todo ruído ou variação vem de um `np.random.Generator` com semente derivada (`_seed` em `render.py`, `_rng` em `synth.py` e `reconstruct.py`). Nada de `np.random.*` global, horário ou ordem de dicionário. Mesmo documento → mesmos bytes: é isso que o teste de determinismo e o cache conferem.
4. **Ganho honesto:** volume só sobe pelo efeito `limiter` do master, que está no documento, aparece no estúdio, pode ser desligado e é medido (LUFS de entrada e saída, pico real, redução de ganho máxima e média, `limited_by`). Nada de normalizar escondido. Dois freios: `max_gain_db` e o orçamento de compressão (redução média ≤ 2,0 dB). No funk "300 no 7" cada dB de ganho a mais só rendia ~0,25 dB de volume: chegar a −9 LUFS custaria 3,4 dB de redução média. De 2,0 para 2,5 dB o volume só sobe ~0,14 dB (60 caixas), e com 2,5 uma caixa de drill de 145 BPM virou 116 BPM na análise de andamento: o teste `test_accuracy_on_all_20_generated_boxes_with_known_bpm_and_key` pega esse tipo de estrago nos ataques. Não afrouxe o teste para subir o volume. Mixagem que não chega ao alvo se corrige na faixa ou no estilo (menos pico no bumbo/808), não afrouxando o orçamento. Teto −2 dBTP porque master acima de −14 LUFS precisa de folga para a codificação com perdas (o MP3 passa o pico do PCM em +0,3 a +1,9 dB, medido). A exportação MP3 ainda decodifica o arquivo e, se passar de −1 dBTP, limita os picos e codifica de novo (`export.MP3_TRUE_PEAK_CEILING_DB`). Medidores `integrated_lufs` e `true_peak_db` conferidos contra o ffmpeg `ebur128` (≤ 0,05 dB em seno, ruído e bateria). Notas e samples precisam de ataque e fade, ou aparece clique.
5. **Nada de dependência pesada no caminho padrão.** O padrão é NumPy, SciPy, soxr, librosa e onnxruntime. Antes de propor uma biblioteca nova:
   - confira a licença (uso comercial);
   - confira se há wheel para Windows `win_amd64` cp312;
   - meça a memória;
   - registre a decisão em `docs/TECHNICAL_DECISIONS.md`.
6. **Instrumentos embutidos são sintetizados**, não gravados. Não prometa "timbre de estúdio". Timbre real entra por samples do usuário (`sampler.py`).

## Medir antes e depois
- Memória (Linux): `/usr/bin/time -v <comando>` ("Maximum resident set size"), ou o campo `max_rss_mb` do `scripts/verify_reference.py`. No Windows esse campo sai `null`: meça pelo Gerenciador de Tarefas.
- Números de referência, medidos no Linux (se uma mudança passar deles, investigue antes de seguir):

  | Operação | Pico de memória |
  |---|---|
  | `verify_reference.py` inteiro, 4 músicas reais (análise + geração + render das caixas), DSP + Basic Pitch | 976 MB |
  | O mesmo com Demucs | 1527 MB |
  | Job completo, música de 10 min | cerca de 1,5 GB |
  | Render de música inteira de 7 min | cerca de 1,4 GB |
- Áudio: siga `beat-engine-verification` (`scripts/make_evidence.py`, `scripts/verify_audio.py`). Rode `tests/unit/test_music_engine.py` e `tests/unit/test_music_export.py`.

## Documentação de bibliotecas
Consulte pelo Context7 antes de usar uma API que o código ainda não usa: librosa (`/websites/librosa_doc`); NumPy e SciPy via `resolve-library-id`. Não confie na memória para parâmetros padrão: eles mudam entre versões (as versões fixadas estão em `backend/requirements.txt`, por exemplo librosa 1.0.1).
