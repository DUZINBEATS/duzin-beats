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
  - o master só **reduz** o ganho até `SAFE_PEAK = 0.98`, nunca aumenta;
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
4. **Ganho honesto:** o master só reduz. Não normalize para cima para esconder uma mixagem fraca. Corrija o volume na faixa ou no estilo. Notas e samples precisam de ataque e fade, ou aparece clique.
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
