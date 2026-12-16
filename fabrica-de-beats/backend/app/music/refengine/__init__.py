"""Motor de REFERÊNCIA: análise completa de uma música enviada e reconstrução instrumental em quatro Beat Boxes.

Etapas (todas calculadas do sinal; nada é simulado):
  audio       -> decodificação segura (estéreo 44,1 kHz para a separação; mono 22,05 kHz para a análise)
  separation  -> voz / bateria / baixo / outros (Demucs htdemucs quando instalado; DSP declarado como alternativa)
  rhythm      -> batidas, compasso (tempo forte), andamento ao longo da música, swing
  drums       -> transcrição da bateria por compasso (bumbo, caixa/palma, chimbal aberto/fechado, percussão)
  pitched     -> notas do baixo e da parte melódica/harmônica (Basic Pitch ONNX quando instalado; pYIN como alternativa)
  harmony     -> tonalidade e acordes por tempo
  timbre      -> escolha dos instrumentos da biblioteca mais próximos dos timbres medidos
  structure   -> seções, entradas e pausas de cada instrumento ao longo da música
  analyze     -> orquestra tudo e monta o perfil gravado no banco
  reconstruct -> transforma o perfil nas QUATRO caixas (eventos MIDI editáveis + áudio do mesmo documento)

Os módulos importam bibliotecas pesadas (librosa, torch) só quando chamados.
"""
