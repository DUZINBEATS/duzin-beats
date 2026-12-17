# Relatório de testes (execução real, neste ambiente)

| Suíte | Comando | Resultado (17/12/2026, neste ambiente Linux) |
|---|---|---|
| **Backend completo** (motor, qualidade, exportação, API, cobrança, proprietário, LGPD, assistente, segurança, referência, migrações 0001–0006 em SQLite, Argon2) | `python -m pytest -q` | **366 testes: 365 aprovados, 0 falhas, 1 pulado** (comparação modelos × migrações, só PostgreSQL), 11 min 37 s. A primeira rodada desta etapa teve **1 falha causada pelo limitador novo**: uma caixa de drill de 145 BPM passou a ser lida como 116 BPM. A correção foi baixar o orçamento de compressão de 2,5 para 2,0 dB, medido em 60 caixas (veja `CHANGELOG.md`); o teste não foi afrouxado |
| Motor de referência (gabarito sintético, perfil, quatro caixas, MIDI = áudio, regras de direitos, tom da caixa = tom da referência) | `pytest tests/unit/test_reference_engine.py tests/unit/test_reference.py` | 17 + 12 aprovados (inclui: cache só vale com o mesmo motor e separador; transcrição com o stdout fechado dá as mesmas notas da biblioteca; vídeo MP4 com índice no fim e arquivo acima do limite geral de envio aceitos como referência) |
| **Fase 1: Spleeter e voz** (leitor do checkpoint, convoluções contra laço direto, convolução transposta pela adjunta, STFT, regra de voz por compasso, presença de melodia por compasso, escolha do separador, pesos reais) | `pytest tests/unit/test_spleeter.py` | 21 aprovados, com os pesos instalados (sem eles, os testes de pesos reais são pulados) |
| Frontend (cliente HTTP, utilitários, paridade de efeitos, varredura de código proibido) | `npm test` | 14 aprovados. A paridade de efeitos pegou o limitador que faltava na tabela da interface; corrigido |
| Tipos, lint e build do frontend | `npm run typecheck; npm run lint; npm run build` | aprovados (antes estavam bloqueados) |
| Lint do backend | `ruff check app scripts` (+ testes novos) | aprovado |
| **Ponta a ponta em Chromium** (app completo) | `npm run e2e` (com `E2E_CHROMIUM` apontando para o Chromium instalado) | **85 verificações aprovadas**, sem violação de CSP e sem erro de console além dos 401 esperados. A análise da referência no e2e usa o método leve (`dsp`), não o Spleeter |
| Auditoria npm | `npm audit --omit=dev` | 0 vulnerabilidades |
| Auditoria Python | `pip-audit -r requirements.txt --no-deps` | **18 alertas em pacotes fixados antes desta etapa**: PyJWT 2.10.1 (17) e python-dotenv 1.0.1 (1). Veja `KNOWN_ISSUES.md` |
| Precisão da análise contra gabarito | `python scripts/accuracy_reference.py --separator spleeter` (ou `dsp`, `demucs`) | tabela em `REFERENCE_ENGINE.md`; arquivos `evidence/reference_accuracy_*.json` |
| **Benchmark realista** (instrumentos amostrados, sem voz, com fala, canto real; 10 músicas) | `python scripts/accuracy_realistic.py ... --separator spleeter --conds ABCD` (comando completo em `PIPELINE_AUDIT.md`) | `evidence/audit/analysis_realistic_*.json`; tabela em `PIPELINE_AUDIT.md`, seção "Fase 1" |
| **Som das caixas** (limitador, orçamento de compressão, MP3 ≤ −1 dBTP, harmonia só quando medida, sugestão de estilo) | `pytest tests/unit/test_music_engine.py tests/unit/test_music_export.py tests/unit/test_music_quality.py tests/unit/test_reference_engine.py` | aprovados dentro da suíte completa. Pelo site, com os 3 funks reais do proprietário (MP3 192 kbps): caixas de −9,3 a −10,3 LUFS e −1,4 a −2,0 dBTP (antes −13,7 a −15,7 LUFS); estilo sugerido Funk nos 3 (antes Trap); "300 no 7" sem camada de acordes inventada (8 faixas). **Ninguém ouviu** |
| Áudio real (4 músicas Creative Commons) | `python scripts/verify_reference.py` | `evidence/reference/report.json` (Demucs) e `evidence/reference_dsp/report.json` (padrão) |

### Motor de referência: as 13 verificações pedidas
| # | Verificação | Como foi provado | Estado |
|---|---|---|---|
| 1 | Separação | **Spleeter 4 stems (padrão)**, Demucs e DSP rodados nas 4 músicas reais e no benchmark realista. SDR medido: instrumental 31,2 dB sem voz, 16,9 dB com canto real; voz 16,8 dB com canto real (Demucs: 19,6 / 19,7) | IMPLEMENTADO E TESTADO (SDR em mistura sintética; sem avaliação de escuta) |
| 2 | BPM | gabarito 10/10 dentro de 1%; músicas reais: Demucs e DSP diferem ≤ 0,2 BPM | IMPLEMENTADO E TESTADO |
| 3 | Tom e acordes | gabarito: padrão (Spleeter) 8/10 exato (10/10 com o relativo), acordes 0,94; DSP 6/10, 0,84; Demucs 9/10, 0,96 | IMPLEMENTADO E TESTADO, precisão abaixo do Demucs |
| 4 | Eventos rítmicos | F1 com gabarito: bumbo 0,96, caixa 0,70, chimbal 0,75 (padrão, Spleeter). Benchmark realista: bumbo 0,82, caixa 0,50, chimbal 0,72 | IMPLEMENTADO E TESTADO, **caixa fraca com timbres reais** |
| 5 | Estrutura | seções em blocos de 4 compassos; teste com emenda de trechos; músicas reais com 2 a 7 seções | PARCIALMENTE (rótulos sensíveis; sem gabarito real) |
| 6 | Perfil | `fb.refprofile/1` versionado, com confiança e fonte por estimativa | IMPLEMENTADO E TESTADO |
| 7 | Influência real | referências contrastantes geram perfis e caixas diferentes; a caixa 1 de cada música se parece mais com ela do que com as outras (4/4, nos dois modos) | IMPLEMENTADO E TESTADO (margem pequena no DSP) |
| 8 | Instrumentos inteligentes | escolha por timbre e gênero, sem dobrar timbre, sem "todos" | IMPLEMENTADO E TESTADO; **sem nome do instrumento** |
| 9 | 4 versões diferentes | 4 `notes_hash` distintos em todas as 8 rodadas reais; variantes v1–v4 | IMPLEMENTADO E TESTADO |
| 10 | MIDI = áudio | o áudio é renderizado das próprias notas do documento; teste: ataques do bumbo renderizado × notas do bumbo no documento, F1 ≥ 0,95 | IMPLEMENTADO E TESTADO (medido no bumbo) |
| 11 | Piano Roll | no navegador, a caixa "Fiel à referência" abre no Piano Roll com as notas desenhadas (e2e); em músicas longas, a densidade de pixels do canvas tem teto para não estourar o limite do navegador | IMPLEMENTADO E TESTADO (navegador); música longa só pelo cálculo |
| 12 | Reprodução e exportação | áudio toca, WAV/MIDI/stems/MP3 baixados e validados | IMPLEMENTADO E TESTADO |
| 13 | Funções antigas preservadas | suíte anterior inteira + e2e (cadastro, planos, bancada, assistente, admin, LGPD) | IMPLEMENTADO E TESTADO |
| — | Voz (Fase 1) | instrumental sem voz: "voz ausente" em 10/10 (antes "voz em 100% dos compassos"); com fala ou canto: presente em 10/10; sem separação: "desconhecido". Com canto real, 9% das notas de melodia ainda vêm da voz (meta era < 3%) | IMPLEMENTADO E TESTADO; **meta de vazamento não atingida** |
| — | Avaliação de escuta por produtores | — | **NÃO FEITA** (eu não ouço áudio) |

## O que cada grupo cobre
- **Qualidade musical objetiva**: nenhum clipping/silêncio, duração correta, equilíbrio de frequências (energia < 150 Hz: mín. 46,7%, média 72,6%, máx. 84,5%; antes ~90%), humanização sutil, swing por perfil e viradas. O detector é testado contra defeitos sintéticos.
- **Referência (motor novo)**: veja a tabela das 13 verificações acima e `REFERENCE_ENGINE.md`.
- **Planos**: cotas Starter 3/Pro 5/Studio 10, nova versão de caixa, exportações, stems, IA; consumo atômico (12 threads, nunca 4 de 3); estorno em falha; créditos renovam sem acumular; carência.
- **Pagamentos** (provedor simulado): sem confirmação do provedor o plano não muda; webhook sem assinatura = 401; duplicado não soma dias; valor divergente não ativa; estorno revoga; reconciliação; sem cobrança duplicada.
- **Proprietário**: ilimitado em tudo (gerações, caixas, versões, importação, exportação, IA, taxa); e-mail exato/verificado/ativo; papel `admin` do banco não vale para outros; sem rota de promoção; pré-cadastro do e-mail do dono não dá poder e `create-admin` retoma a conta.
- **Assistente**: propor ≠ executar; as 16 ferramentas executam a operação real após aprovação; ids alheios/inventados/de outro projeto descartados; proposta velha falha sem alterar; histórico informa cada decisão ao provedor; cota 50/100; falha do provedor estorna; voz só no Studio; privacidade; adaptadores Anthropic/OpenAI-compatível contra servidor HTTP local.
- **LGPD**: exportação completa sem segredos; exclusão com senha, arquivos apagados, pagamentos sem vínculo.

## Não rodou aqui
PostgreSQL/Redis/worker RQ reais (RQ só com fakeredis), PowerShell (inclusive o `prepare-models` do `setup.ps1`), Docker (inclusive o volume de modelos), Nginx, Windows de verdade, PC de 4 GB de verdade (o Spleeter foi medido em Linux), Mercado Pago real, provedor de IA real, voz no navegador, celular real, **avaliação de escuta**. Veja `KNOWN_ISSUES.md`.
