---
name: beat-engine-verification
description: Como PROVAR que o motor musical da Fábrica de Beats funciona — gerar as quatro Beat Boxes, renderizar áudio real, medir (pico, RMS, silêncio, espectro, onsets), checar independência entre caixas, determinismo, exportações (WAV, MP3, MIDI, stems) e gerar evidências ouvíveis. Use sempre que mexer em geração, estilos, instrumentos, DSP, render, edição, bancada ou exportação, ou quando o usuário perguntar se o áudio "está bom", "é real" ou "funciona".
---

# Verificação do motor de áudio

Código sem teste não conta. Prove com números e arquivos.

## Checklist mínimo após qualquer mudança no motor
1. `python -m unittest tests.unit.test_music_engine tests.unit.test_music_export -v` (dentro de `backend/`).
2. `python scripts/make_evidence.py` → gera `evidence/` com 20 MP3 (5 estilos × 4 caixas), `report.json` e `REPORT.md`.
3. Confira no relatório, para CADA caixa: duração > 0, pico ≤ −0,1 dBFS, sem amostras estouradas, silêncio < 5 %, `finite = true`, onsets > 0 e centróide espectral plausível (graves dominam em trap/drill/funk).
4. Independência: 4 hashes de notas distintos e 4 áudios distintos por geração; editar uma caixa não altera as outras três; combinar não altera as originais (o teste compara hashes antes/depois).
5. Determinismo: mesmo documento → mesmos bytes de áudio.
6. Software externo: `python scripts/verify_audio.py arquivo.wav|mp3` usa `ffprobe` para abrir o arquivo fora do nosso código e compara a duração.

## Armadilhas já encontradas
- Instrumentos embutidos são **sintetizados** (não são gravações). Diga isso ao usuário; samples próprios entram pela importação WAV.
- MP3 exige `ffmpeg` no PATH (ou `FFMPEG_PATH`). Sem ele, o export MP3 deve falhar com mensagem clara — nunca fingir sucesso.
- Teste de mutação: quebre de propósito uma proteção e confirme que o teste falha (testes que nunca falham não provam nada).

## O que reportar
Comando exato, saída real, caminhos dos arquivos de áudio e as medições. Se algo não pôde ser executado, diga por quê.
