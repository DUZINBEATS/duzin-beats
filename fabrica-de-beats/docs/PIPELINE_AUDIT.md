# Auditoria do pipeline "música de referência → quatro type beats"

Data: 2026-12-16. Código auditado: commit `bc0f824`. Esta auditoria não muda o produto.

O documento responde três perguntas: o que o motor **realmente** extrai do áudio, o que ele **não** consegue extrair e que tecnologia falta para cada etapa.

Os números saíram de execuções reais. Os scripts e os JSON estão no repositório (ver "Como reproduzir").

## Como foi medido (e por que o benchmark antigo não bastava)

O benchmark anterior (`reference_accuracy_*.json`) tinha um viés sério. As músicas de teste eram tocadas pelos **mesmos sintetizadores** que o motor usa como molde para reconhecer bateria e timbre. Ele media o motor reconhecendo os próprios sons.

O benchmark novo (`scripts/accuracy_realistic.py`) funciona assim:
1. Parte de 10 partituras com gabarito: 2 por estilo, 16 compassos, com BPM, tom, acordes, bateria, baixo e melodia conhecidos.
2. Cada partitura vira MIDI e é tocada pelo **FluidSynth** com o SoundFont **MuseScore General**: instrumentos amostrados de verdade, com reverb. É uma ferramenta de teste e não entra no produto.
3. Cada música roda em três condições:
   - **A**: só o instrumental.
   - **B**: instrumental + voz cantada (linha nova, timbre de voz amostrado "Voice Oohs") no mesmo volume.
   - **C**: instrumental + fala (LibriSpeech, CC BY 4.0) no mesmo volume, como aproximação de um rap.
4. Cada mix passa pelo caminho completo do produto: separação → análise → transcrição.

Comparamos o separador padrão (**DSP**, nas 10 músicas) com o **Demucs** (modelo de IA, opcional, nas 5 primeiras músicas de cada estilo).

**Limites honestos do benchmark:**
- As partituras são do gerador antigo: quantizadas, simples e curtas (~30 s).
- A "voz" não tem letra nem efeitos.
- Gravações reais têm compressão, 808 distorcido, vozes dobradas e sidechain. Por isso os números abaixo são **melhores** do que o motor conseguirá em músicas reais.
- Não há gabarito de seções (16 compassos é curto demais) nem de instrumentos em músicas reais.

## Resultado por etapa

| # | Etapa pedida | O que o código faz hoje | O que realmente extrai (medido) | O que NÃO consegue | Tecnologia necessária |
|---|---|---|---|---|---|
| 1 | Receber e decodificar a música inteira | ffmpeg via pipe, até 10 min / 40 MB (`reference_io.py`, `audio.decode_stereo`) | Música inteira, estéreo, 44,1 kHz | — | Nada: funciona |
| 2 | Processar e medir características | Grade de tempo própria, tom (acordes + perfil), loudness, espectro | BPM certo em **9/10** (A) e **6/10** com fala (C, DSP). 1º tempo ≤ 50 ms em 10/10 (A). Tom exato em **9/10** | Com fala por cima, o andamento erra 4 de 10 | Separação de verdade antes da grade. Com Demucs: 5/5 em A, B e C |
| 3 | Separar voz e instrumental | **Padrão DSP**: HPSS mono + passa-baixas em 180 Hz → bateria, "grave", "resto". **Não existe stem de voz**: a voz fica misturada no "resto". Demucs existe, mas desligado: licença dos pesos incerta e ~1,5 GB de RAM | DSP: voz **não separada** (a tela diz isso). Demucs: separa, ~0,5–0,9× o tempo real em 4 núcleos | **Separação vocal no modo padrão**. E um defeito: com Demucs, o sistema diz "voz presente" em **3 de 5 músicas sem voz nenhuma** (vazamento no stem vocal + limiar relativo) | Modelo de separação com licença comercial (abaixo: **Spleeter 4 stems, MIT**) e detector de voz com limiar absoluto/relativo ao mix |
| 4 | Analisar o instrumental separado | Bateria, baixo e "resto" analisados em stems separados. Com DSP, o "resto" inclui a voz | Com voz (B, DSP), **14%** das notas de "melodia" e **15%** das de "harmonia" são a própria voz. O F1 da melodia cai de 0,58 → 0,43. Com Demucs: 0,6% e 1,4% | Instrumental limpo no modo padrão | Separação (etapa 3) |
| 5a | Bumbo, caixa, chimbal, percussão | NMF com moldes iniciados nos **sons da própria biblioteca** | Bumbo F1 **0,86** (DSP) / **0,94** (Demucs). Chimbal **0,73** / **0,76**; com fala (C, DSP) cai para **0,34**. **Caixa F1 só 0,41 (DSP) e 0,43–0,46 (Demucs)** | A caixa fica ruim **mesmo com stem de bateria limpo**: o gargalo é o transcritor, não a separação. Percussão brasileira (pandeiro, tantã, surdo) só por mapeamento de papel | Transcritor de bateria com moldes de **kits reais amostrados** (MIT/CC0) + classificador treinado em áudio que nós mesmos renderizamos. Meta: caixa F1 ≥ 0,75 |
| 5b | Baixo | Basic Pitch (Apache-2.0) no stem de grave | Notas do baixo F1 **0,59** (DSP) → **0,79** (Demucs). A separação é a alavanca | No DSP, o "grave" é tudo abaixo de 180 Hz: rabo do 808 + bumbo + baixo juntos | Stem de baixo por modelo + correção de oitava/vazamento do bumbo |
| 5c | Melodia | Basic Pitch no "resto" + regra **"nota mais aguda de cada ataque"** | F1 **0,57** (A, DSP). **Pagode: 0,11–0,20 até com Demucs**: o cavaquinho denso "vira" a melodia | Separar a melodia principal do acompanhamento quando há instrumentos densos | Rastreamento de linha por continuidade e timbre, com **confiança**. Abaixo do limiar: "melodia principal não identificada" (não inventar) |
| 5d | Acordes | Croma + Viterbi com moldes de acordes | Raiz por compasso **0,90** (A, DSP). Com fala (C): **0,76**, mínimo 0,06. Com Demucs: **0,99–1,0** | Acordes com a voz por cima no modo padrão | Separação. O algoritmo de acordes se sustenta quando o instrumental está limpo |
| 5e | Instrumentos | **Não identifica instrumentos.** Mede descritores de timbre e escolhe o mais parecido entre 3–7 sintetizadores da biblioteca, com bônus para o padrão do gênero | Família do instrumento da melodia **por timbre puro: 4/8 certas** (DSP, A). O acerto "7/8" vem do padrão do estilo, não do áudio. Baixo "certo" porque o estilo decide (808 no trap, elétrico no pagode) | Dizer "isto é um piano / violão / sanfona / sintetizador" com confiança | Classificador de eventos sonoros. Candidato: **YAMNet** (Google, código Apache-2.0; 521 classes AudioSet, com Piano, Electric piano, Organ, Synthesizer, Guitar, Bass guitar, Accordion, Violin, Brass, Singing, Rapping), rodando em cada stem por seção. Responde "provável: piano (0,62)" ou "não identificado". Licença dos pesos: ver tabela de tecnologias |
| 5f | Estrutura | Novidade de Foote + nomes por heurística (energia/posição) | Seções e "quem toca" por compasso. Os nomes são **estimativa** (já marcados assim). **Sem gabarito: precisão não medida** | Provar que "Refrão" é refrão | Rótulos por repetição (matriz de autossimilaridade de croma + padrão de bateria) com confiança. Para provar a precisão: músicas reais autorizadas **com seções anotadas** |
| 6 | Virar eventos MIDI | Listas internas de notas por papel (compasso, posição, duração, altura, força, microtempo) | Sim, para bateria, baixo, melodia e harmonia | Os eventos **não têm confiança por nota**. O MIDI da análise não é mostrado ao usuário (e só poderia ser no modo fiel, com direitos) | Confiança por evento, e exportar o "MIDI da análise" só para quem declarou direitos |
| 7 | Quatro versões originais | `reconstruct.py` | Ver "Geração", abaixo | Quatro interpretações de fato diferentes e originais | Reprojetar a geração (abaixo) |
| 8 | Renderizar, mixar, disponibilizar | 33 instrumentos **sintetizados**. Master: compressor suave + redução estática de ganho | Ouvível, editável e exportável. **True peak −0,15 dBTP** (estoura ao virar MP3/streaming). Loudness −12,3 a −14 LUFS. O ganho estático corta 1,6–2,2 dB | Timbre realista. Volume competitivo sem distorção | Instrumentos amostrados (SoundFont **MuseScore General, MIT**, licença conferida) + limitador de true peak (−1 dBTP) + alvo de loudness por gênero |

### Números completos da análise

| Métrica | DSP · A | DSP · B (voz) | DSP · C (fala) | Demucs · A | Demucs · B | Demucs · C |
|---|---|---|---|---|---|---|
| Músicas | 10 | 10 | 10 | 5 | 5 | 5 |
| BPM correto | 9 | 9 | **6** | 5 | 5 | 5 |
| Raiz do acorde (média) | 0,90 | 0,89 | **0,76** | 1,00 | 1,00 | 0,99 |
| Baixo F1 (nota exata) | 0,59 | 0,56 | 0,49 | **0,79** | 0,76 | 0,74 |
| Melodia F1 | 0,57 | **0,43** | 0,46 | 0,49 | 0,49 | 0,49 |
| Notas de "melodia" que são a voz | — | **14%** | — | — | 0,6% | — |
| Bumbo F1 | 0,86 | 0,86 | 0,71 | 0,94 | 0,94 | 0,94 |
| Caixa/palma F1 | **0,41** | 0,43 | 0,39 | **0,43** | 0,46 | 0,44 |
| Chimbal F1 | 0,73 | 0,62 | **0,34** | 0,76 | 0,76 | 0,77 |
| Voz relatada | 0/10 (não separa) | 0/10 | 0/10 | **3/5 sem voz existir** | 5/5 | 5/5 |
| Tempo de análise (27–38 s de música) | 3,5 s | 3,5 s | 3,4 s | 22 s | 28 s | 19 s |

Comparação justa nas mesmas 5 músicas (DSP → Demucs):
- baixo 0,59 → 0,79;
- acordes 0,83 → 1,00;
- chimbal com fala 0,34 → 0,77;
- caixa 0,41 → 0,43 (não melhora);
- melodia **sem voz** 0,58 → 0,49 (piora).

Separação por modelo também erra. Nas músicas sem voz, parte do sintetizador/lead foi parar no stem de "voz". É isso que explica o falso "voz presente" e a queda da melodia. Qualquer separador precisa de checagem: energia do stem vocal relativa ao mix e um classificador de voz, não só "tem energia".

Fontes: `evidence/audit/analysis_realistic_dsp.json` e `evidence/audit/analysis_realistic_demucs.json`.

## Geração (etapas 7 e 8), medida em "Vibe Ace" (CC BY, Kevin MacLeod)

Fonte: `evidence/audit/generation_vibe_ace.json`. A sobreposição entre caixas veio do script de auditoria da sessão. Medido no modo inspirado, estilo sugerido funk, 61 s.

| O que foi medido | Caixa 1 | Caixa 2 | Caixa 3 | Caixa 4 |
|---|---|---|---|---|
| Ataques do baixo copiados da referência | 100% | 100% | 99,5% | 100% |
| Ataque **e** nota do baixo iguais à referência | 78% | 78% | 76% | 77% |
| Maior trecho seguido de baixo copiado (notas) | **54** | 45 | 43 | 42 |
| "Semelhança do baixo" que o motor registra | 0,78 | 0,78 | **0,49** | 0,76 |
| Melodia: notas do acorde nos tempos fortes | 46% | 49% | 66% | 44% |
| Melodia: compassos com motivo repetido | **0%** | 0% | 0% | 0% |
| Loudness / true peak | −13,1 LUFS / −0,17 dBTP | −14,0 / −0,15 | −12,5 / −0,17 | −12,3 / −0,17 |

Notas idênticas entre pares de caixas (Jaccard):

| Pares | Bateria | Harmonia |
|---|---|---|
| 2-3 / 2-4 / 3-4 | 0,77–0,91 | — |
| 1-2 / 1-3 / 2-3 | — | **1,00** (idêntica) |

A caixa 1 só parece diferente na bateria porque desloca cada ataque com o microtempo: o padrão é o mesmo.

Conclusões da geração:
1. **O baixo é a linha da referência.** No modo inspirado, 100% dos ataques e ~77% das notas são iguais, em trechos de até 54 notas seguidas. Isto está fora do que o modo inspirado promete.
2. **A métrica interna de semelhança do baixo está errada.** Ela compara nota por índice, e as notas de passagem desalinham a comparação. Na caixa 3 ela registra 0,49 quando a cópia real é 0,76.
3. **A melodia é original, mas não é música.** As alturas são sorteadas nota a nota: nenhum motivo se repete e só metade das notas fortes cai em nota do acorde.
4. **As quatro caixas não são quatro interpretações:**
   - a bateria tem o mesmo padrão nas quatro;
   - a harmonia é idêntica nas caixas 1, 2 e 3;
   - as caixas 1 e 3 usam os mesmos instrumentos;
   - o que muda de verdade: a melodia sorteada, a troca de timbre e alguns efeitos.
5. **Mix:**
   - não há limitador: o pico real fica a −0,15 dBTP e estoura na conversão para MP3/streaming;
   - o volume fica abaixo do comercial;
   - todos os timbres são sintetizados.

## Tecnologia escolhida por etapa (licença conferida na fonte primária)

| Para quê | Tecnologia | Licença (fonte) | Custo no PC de 4 GB | Situação |
|---|---|---|---|---|
| Separar voz, bateria, baixo e resto | **Spleeter 4 stems** (Deezer) | Código **e modelos pré-treinados sob MIT**: "Spleeter source code and pre-trained models are available on github and distributed under a MIT license". Treino em dados internos da Deezer, **sem MUSDB**. Fonte: artigo JOSS 10.21105/joss.02154, revisado por pares, escrito pela Deezer. O README diz "The code of Spleeter is MIT-licensed" | Download único de **146 MB** (`4stems.tar.gz`, release v1.4.0, acesso conferido). O original exige TensorFlow; o plano é ler o checkpoint e rodar a U-Net em **NumPy**, sem TensorFlow. RAM e tempo estimados, **ainda não medidos** | Qualidade publicada: voz SDR **6,55–6,86 dB** no MUSDB18. O Demucs de 2019 tinha 7,05; o htdemucs atual tem ~9,0. **Pior que o Demucs, mas com licença clara** |
| Separação de alta qualidade (opcional) | Demucs htdemucs | Código MIT. O README do autor diz "The license of the weights is not clear" | ~1,5 GB de RAM, ~0,7× o tempo real em CPU | Fica **opcional e desligado**: só com decisão jurídica do proprietário ou em servidor GPU |
| Separação por serviço externo (opcional) | LALAL.AI / AudioShake / Music.AI | Termos comerciais e preço da API por minuto **não verificados** | Zero no PC; custo por minuto de áudio | **DEPENDENTE DE SERVIÇO EXTERNO** (chave e contrato) |
| Notas de baixo, melodia e harmonia | Basic Pitch (Spotify), já instalado | Apache-2.0 | Já em uso | Mantém; o ganho vem do stem limpo |
| Identificar instrumentos (provável + confiança) | **YAMNet** (Google) | Código Apache-2.0 (arquivo LICENSE de `tensorflow/models` cobre `/research`). Os pesos (`yamnet.h5`, 15 MB, `storage.googleapis.com/audioset`) não têm licença no README. A página do TF Hub/Kaggle que lista Apache-2.0 **não pôde ser conferida nesta sessão** | 15 MB, 3,7 M parâmetros, ~69 M multiplicações por janela de 0,96 s | **Licença dos pesos a confirmar** antes de ativar. Qualidade publicada modesta (mAP 0,306 no AudioSet): serve para "provável", nunca para afirmar |
| Timbres realistas | SoundFont **MuseScore General** (Lite, SF3, 40 MB) | **MIT**, com partes CC0 e domínio público. Fonte: arquivo `copyright` do pacote Debian `musescore-general-soundfont-small` 0.2.1-1, lido nesta sessão. Os avisos de copyright devem acompanhar | Subconjunto curado de ~10–15 MB, tocado por um player NumPy próprio (sem FluidSynth no produto) | Os 33 instrumentos atuais continuam. Os amostrados entram como opção nova |
| Master | Limitador de true peak + loudness BS.1770 | Código próprio | Leve | A implementar |

## O que não dá para prometer (e por quê)

- **"Compreensão musical" no sentido humano não existe em nenhum sistema.** O que dá para construir é uma representação simbólica da música:
  - grade de compassos;
  - acordes por compasso;
  - notas de baixo e melodia;
  - ataques de bateria por peça;
  - seções por repetição;
  - instrumentos prováveis;

  cada item com confiança medida, e um gerador que use isso com estrutura musical (motivos e frases), não só estatísticas.
- **Identificar instrumentos em mix polifônico é um problema em aberto.** Com o classificador, o produto dirá "provável" ou "não identificado". Nunca afirmará sem confiança.
- **Qualidade de separação com licença comercial clara tem teto.** O Spleeter é pior que o Demucs, e o melhor modelo aberto tem licença incerta. Os serviços pagos podem ser melhores, mas custam por minuto.
- **Precisão em músicas reais só se prova com músicas reais autorizadas e anotadas.** Hoje temos 4 faixas Creative Commons sem gabarito. **Nenhuma é funk, trap, drill, pagode ou sertanejo de verdade.** Para provar a precisão nos cinco estilos, o proprietário precisa fornecer faixas autorizadas desses gêneros, de preferência com as seções anotadas.

## Ordem proposta (a raiz primeiro)

1. **Separação** (Spleeter 4 stems em NumPy):
   - corrigir o falso "voz presente";
   - voz separada disponível ao usuário só quando aconteceu;
   - se não aconteceu, dizer claramente.

   Meta medida no benchmark realista: as notas de "melodia" vindas da voz caem de 14% para < 3%, e o BPM com fala volta a 10/10.
2. **Análise:**
   - transcritor de bateria com moldes de kits reais (meta: caixa F1 ≥ 0,75);
   - melodia com confiança (abstém quando ambígua);
   - correção de oitava do baixo;
   - classificador de instrumentos (se a licença dos pesos for confirmada);
   - estrutura por repetição.
3. **Geração:**
   - baixo original com teto de semelhança medido do jeito certo (ataque + nota, trechos seguidos);
   - melodia por motivos;
   - quatro caixas que diferem de verdade em bateria, harmonia (ritmo e voicing), baixo e arranjo.
4. **Som:** instrumentos amostrados (MIT) + limitador/loudness.

Cada fase tem antes e depois no benchmark realista e nas faixas CC, mais um pacote de escuta humana.

## Como reproduzir

Pré-requisitos de teste: `fluidsynth` no PATH, o SoundFont `MuseScore_General_Lite.sf3` e uma fala LibriSpeech CC BY 4.0. Nada disso vai para o produto. Na pasta `backend`:

```
python scripts/accuracy_realistic.py --out ../evidence/audit/analysis_realistic_dsp.json --sf MuseScore_General_Lite.sf3 --speech 198-209-0000.hq.ogg --separator dsp --songs 10 --conds ABC
python scripts/accuracy_realistic.py --out ../evidence/audit/analysis_realistic_demucs.json --sf MuseScore_General_Lite.sf3 --speech 198-209-0000.hq.ogg --separator demucs --songs 5 --conds ABC
python scripts/audit_generation.py --ref Kevin_MacLeod_-_Vibe_Ace.hq.ogg --out ../evidence/audit/generation_vibe_ace.json
```
