---
name: reference-beat-generation
description: Geração das quatro Beat Boxes a partir do perfil da música de referência na Fábrica de Beats (backend/app/music/refengine/reconstruct.py) — lentes por estilo, variantes v1 a v4, escolha de instrumentos por timbre, groove medido, acordes, baixo, melodia nova com teto de semelhança, modo inspirado/fiel e as regras de originalidade e licença. Use sempre que mexer em como a referência vira caixas; ao criar estilo, variação ou instrumento para esse fluxo; ao cogitar IA geradora de música (MusicGen, APIs de música); ou quando perguntarem se as caixas "parecem a referência", "copiam a música" ou "estão amadoras".
---

# Geração por referência (Type Beat em quatro caixas)

O produto vende beats **originais** no estilo de uma referência. Dois erros destroem o produto:
- caixas que não lembram a referência, porque a análise não influenciou nada;
- caixas que copiam a referência: melodia, riff ou gravação de terceiros.

Esta skill guarda o equilíbrio entre os dois. A análise que alimenta tudo está na skill `reference-analysis`.

## Contrato (o que não pode quebrar)
- **Exatamente quatro caixas independentes**, com a mesma identidade da referência: tom, BPM, forma e groove.
  - Cada caixa tem semente, notas, instrumentos e áudio próprios.
  - A ordem vem de `PROFILE_ORDER` e os nomes de `BOX_LABELS`:

  | Caixa | Perfil | Nome na tela | O que muda |
  |---|---|---|---|
  | 1 | `reference` | Fiel à referência | Leitura mais próxima permitida |
  | 2 | `commercial` | Timbres e instrumentação | Timbre e instrumentação |
  | 3 | `creative` | Bateria e baixo | Pequenas variações de bateria, baixo e desenvolvimento |
  | 4 | `experimental` | Arranjo e produção | Outra leitura de arranjo e produção |

  Os parâmetros de cada uma estão em `VARIANTS`.
- **O que vem da referência:**
  - groove por batida, medido;
  - padrões de bateria consolidados por seção (`consolidate_drums`);
  - acordes por compasso (`bar_chords`), **só quando a análise mediu harmonia** (`harmony_reliable`). Sem harmonia medida: nenhuma camada de acordes (nem a segunda harmonia do gênero), `meta.progression` nulo, `meta.reference.harmony_measured: false`, e a melodia/gancho segue a escala do tom apoiada na tônica (`Builder.harm_chords`). O baixo continua igual (usa a leitura do baixo em `self.chords`);
  - ritmo e fundamentais do baixo;
  - ritmo da melodia (posições e durações). Só varia nas caixas 3 e 4 (`melody_rhythm_variation`);
  - forma, seções e marcadores.
- **Alturas da melodia:**
  - no modo inspirado, as alturas são novas (`_new_pitches`): no máximo 30% iguais às da referência (`MELODY_PITCH_CEILING`) e no máximo 4 intervalos seguidos iguais (`MELODY_RUN_CEILING`);
  - no modo fiel, as notas transcritas da referência são reproduzidas. É por isso que esse modo exige a declaração de direitos.
- **O timbre é sempre novo:** sintetizado ou sample do usuário, nunca a gravação.
- **Instrumentos.**
  - Escolhidos por distância de timbre aos stems (`timbre.rank`, `choose_instruments`), dentro da lente do estilo (`LENS`). Exemplo: no pagode, bumbo vira surdo, caixa vira tantã e chimbal vira pandeiro.
  - `_distinct_layers` impede duas camadas com o mesmo timbre.
  - `SECOND_HARMONY` e `GENRE_COMP` dão a segunda harmonia e o padrão de cavaquinho.
- **Tom:** a caixa sai no tom pedido ou no tom da análise. Só transpõe (`_transposed`) quando os dois diferem. Um teste de API e o e2e conferem que as quatro caixas saem no tom da referência.
- **Duração:** `box_bars` limita a caixa a 160 compassos e 240 s (`MAX_BARS`, `MAX_BOX_SECONDS`). A análise cobre a música inteira, mas a caixa cobre só o começo das músicas longas. É uma limitação documentada, não um defeito escondido.
- **Os 5 estilos** (`STYLES`): funk, trap, drill, pagode, sertanejo. Estilo novo precisa de lente, papéis e testes.
- **Sugestão de estilo** (`suggest_style`, usada como padrão quando o usuário não escolhe): andamento por faixa e, na oitava rápida (110–170 BPM), **onde cai a caixa/palma**: no passo 8 de 16 (meio-tempo) é trap/drill; nos tempos 2 e 4 ou sincopada, funk. Antes, funk a 128–135 BPM saía "trap" (faixas de andamento sobrepostas). Medido em 23 referências (20 sintéticas dos 5 estilos + 3 funks reais): 18 acertos, contra 10 da regra anterior; os 3 funks reais saem funk. Erros que continuam: drill sintético sai trap (mesmos traços), sertanejo em tom menor a 124 BPM sai funk. Mexeu nos pesos? Rode a mesma tabela e registre.

## Originalidade e licença
- **Modo `fiel`** só com declaração de direitos. O servidor recusa sem `rights_confirmed` (`services/studio.py`, código `rights_required`) e registra `rights_confirmed_at` na auditoria. O produto comercial padrão é o modo `inspirado`.
- **Proibido no modo inspirado:** copiar melodia, gancho ou riff reconhecível.
- **Proibido em qualquer modo:**
  - pôr no resultado stems, trechos ou samples da referência (nem no modo fiel, que reaproveita notas, nunca a gravação);
  - usar modelos com pesos não comerciais (MusicGen é CC-BY-NC);
  - usar APIs geradoras de música (vidIQ, Abracadabrax e semelhantes) no lugar do motor. Elas trocam o motor por um modelo de terceiros, com treino e licença desconhecidos, e quebram a garantia "MIDI = áudio = sessão editável".
- **Pendência aberta, não resolvida: o baixo.**
  - No modo inspirado, a linha de baixo mantém o ritmo e as fundamentais e quintas da referência. Só as notas de passagem mudam, com 55% de chance (`Builder.bass`).
  - Não há teto como o da melodia. Em áudio real, `bass_pitch_match` deu de 0,2 a 1,0.
  - Um riff de baixo marcante pode ser elemento protegido. Não mude esse comportamento sem decisão do proprietário. Ao mexer no baixo, meça `bass_pitch_match` e registre.
  - Nas caixas 1 e 2, o ritmo da melodia também é o da referência. Com alturas novas, isso tende a não ser reconhecível, mas ninguém avaliou ouvindo.

## Provar que a referência influenciou (e não foi copiada)
1. Rode `scripts/verify_reference.py` em pelo menos duas referências contrastantes (BPM, tom e gênero diferentes) e confira no `report.json`:
   - `own_reference_is_most_similar` verdadeiro para todas;
   - 4 `notes_hash` distintos por referência;
   - `melody_pitch_match` ≤ 0,30;
   - pico ≤ 0,98.
2. A diagonal da similaridade cruzada é quase trivial, porque a bateria da caixa 1 deriva da bateria da referência. Confira também que tom, BPM e seções das caixas mudam quando a referência muda.
3. Testes:
   - `python -m pytest tests/unit/test_reference_engine.py -q`;
   - o e2e (`npm run e2e` em `frontend/`) cobre as caixas no tom da referência e a caixa aberta no Piano Roll.
4. **Ouvir.** Métrica não mede gosto. Ninguém ouviu as caixas com critério de produtor ainda. Não declare "qualidade profissional" sem essa escuta. Para medir o áudio em si, use `beat-engine-verification`.
