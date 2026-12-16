# Decisões técnicas

| # | Decisão | Por quê | Custo / limite |
|---|---|---|---|
| 1 | **Instrumentos sintetizados por DSP** (33), não samples gravados | Não há biblioteca de samples com licença comercial; sintetizar é áudio real gerado, reprodutível e sem risco de direitos | Soam sintéticos; samples próprios entram por importação WAV |
| 2 | **Composição simbólica** (padrões + regras musicais + validação) em vez de modelo generativo de áudio | Resultado editável (notas, instrumentos), determinístico, sem GPU, sem licença restritiva. Pesos do MusicGen são não comerciais | Qualidade depende de revisão musical dos padrões (em `styles/builders.py`, em dados) |
| 3 | **NumPy + SciPy** para DSP e renderização | Rápido (1–3 s por caixa), maduro, licença permissiva | Render no processo da API (mover para workers em produção) |
| 4 | **Documento versionado e imutável** (`fb.beatbox/1`) | Edição não destrutiva, desfazer, bancada por referência, reprodutibilidade | Documento JSON por versão (tamanho ok para beats; vigiar em projetos enormes) |
| 5 | **RQ** (não Celery) | Só precisa do Redis que já existe; mais simples para quem não é programador | RQ não roda nativo no Windows: use `JOBS_MODE=thread` ou Docker |
| 6 | **Estado do job no banco**, fila só transporta | Recuperação de interrompidos e progresso real | — |
| 7 | **Áudio por `fetch` autenticado → blob** (sem links públicos) | Arquivos privados nunca ficam acessíveis por URL permanente | Memória do navegador (cache de 16 arquivos) |
| 8 | **MP3 via ffmpeg** | Evita embutir codificador com patente/licença própria | Depende do ffmpeg no servidor (falha com mensagem clara) |
| 9 | **Validação própria de entrada** (sem Pydantic) | Menos uma dependência; testável sem instalar nada | Mais código para manter |
| 10 | **Roteador React próprio** (sem react-router) | Permitiu verificar o build e o teste de ponta a ponta sem instalar pacotes | Trocar por react-router é simples se crescer |
| 11 | **Token de acesso só em memória + refresh em cookie HttpOnly/SameSite=Strict + CSRF assinado** | Resiste a XSS e CSRF | Recarregar a página faz uma renovação |
| 12 | **Pré-escuta de parte renderiza só as faixas do grupo** | O que se ouve é exatamente o que será combinado | Renderização por clique (rate limit por usuário) |
| 13 | **Combinação zera mudo/solo das faixas copiadas** | Combinar traz partes audíveis | Quem quiser mudo ajusta depois no Mixer |
| 14 | **YouTube só pelo player oficial (nocookie)** | Termos da API proíbem extrair o áudio | Sem análise de BPM/tom da referência |
| 15 | **Versões de dependências fixadas offline** | Reprodutibilidade | Rode `pip-audit` e `npm audit`; algumas versões podem ter avisos |
| R1 | **Análise da música inteira por blocos clássicos de MIR (NumPy/SciPy/librosa) + modelos opcionais trocáveis** | Roda num PC de 4 GB sem GPU; cada etapa tem confiança e fonte; provedores (`Separator`, `Transcriber`) trocáveis por Demucs, GPU ou API | Separação DSP não separa a voz; qualidade de separação inferior ao Demucs |
| R2 | **Demucs desligado por padrão** (`SEPARATION_BACKEND=dsp`) | Os PESOS do Demucs não têm licença clara para uso comercial (README do autor); MUSDB18 é acadêmico | Liga só por decisão jurídica sua |
| R3 | **Basic Pitch via ONNX, instalado `--no-deps`** | Apache-2.0 em código e pesos; o pacote puxaria TensorFlow (sem wheel no Python 3.12) | Instalação manual de um passo a mais |
| R4 | **Reconstrução simbólica (notas) em vez de reaproveitar áudio** | Nada da gravação é reutilizado; resultado editável no Piano Roll/Mixer; MIDI = áudio | Timbre limitado aos instrumentos sintetizados |
| R5 | **Melodia nova com teto medido** (≤ 30% de alturas iguais, ≤ 4 intervalos iguais seguidos) no modo padrão | Fidelidade de identidade sem copiar melodia protegida | Teto é critério técnico, não parecer jurídico |
| R6 | **Caixa limitada a 4 min; análise sempre inteira** | Render de 7 min passava de 1,4 GB; type beat raramente passa de 4 min | Músicas longas perdem o trecho final na caixa (o final é recomposto) |
| R7 | **STFT em blocos com resultado idêntico** (erro relativo ~1e-7) | Memória constante com a duração (10 min cabem em ~1,1 GB) | Código um pouco mais longo |
| R8 | **Basic Pitch (ONNX) na instalação padrão**, pYIN só como reserva | Com gabarito, no modo DSP: baixo 0,26 contra 0,02 e acordes 0,84 contra 0,67, com a mesma memória e metade do tempo | Instalação com `--no-deps` e `resampy` 0.4.3, fora da faixa declarada pelo pacote: o `pip check` reclama. Se faltar algo, o log avisa e a análise piora |
