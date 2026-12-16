# Músicas de referência usadas nos testes reais (Creative Commons)

O áudio das referências **não está no repositório nem no ZIP**. Para baixar e conferir o SHA-256:
`backend\.venv\Scripts\python.exe backend\scripts\fetch_test_references.py referencias-teste`.

| Arquivo | Obra e atribuição | Licença declarada | Fonte do arquivo | SHA-256 |
|---|---|---|---|---|
| `Karissa_Hobbs_-_Lets_Go_Fishin.hq.ogg` (133 s, com voz) | "Let's Go Fishin'", Karissa Hobbs (álbum *Age of Flowers*) | **conflitante**: o texto do Free Music Archive diz CC BY 3.0; o registro do librosa diz CC BY-NC-SA 4.0. Tratada como **CC BY-NC-SA 4.0**, a mais restritiva | registro de dados do librosa (`librosa/data`), origem https://freemusicarchive.org/music/Karissa_Hobbs/Age_of_Flowers/09_Lets_Go_Fishin/ | `85901bde…bb3319` |
| `Kevin_MacLeod_-_Vibe_Ace.hq.ogg` (61 s, instrumental) | "Vibe Ace", Kevin MacLeod (incompetech.com) | CC BY (3.0 no FMA; 4.0 no registro do librosa) | `librosa/data`, origem https://freemusicarchive.org/music/Kevin_MacLeod/Jazz_Sampler/Vibe_Ace | `73d6443e…1f1779` |
| `admiralbob77_-_Choice_-_Drum-bass.hq.ogg` (25 s, só bateria e baixo) | "Choice", Admiral Bob feat. Snowflake; trecho reduzido a bateria e baixo por Brian McFee (2020) | **CC BY-NC** (3.0 no texto, 4.0 no registro) | `librosa/data`, origem http://dig.ccmixter.org/files/admiralbob77/61638 | `57b4d954…7d4576` |
| `spleeter_audio_example.mp3` (11 s, com voz) | "Slow Motion Dream", Steven M Bryant, feat. CSoul, Alex Beroza e Robert Siekawitch | CC BY 3.0 (crédito no README do Spleeter) | https://raw.githubusercontent.com/deezer/spleeter/master/audio_example.mp3 | `4b431d53…909507` |

## O que está no repositório
- `report.json` (Demucs + Basic Pitch) e `../reference_dsp/report.json` (DSP + Basic Pitch, a configuração padrão do PC de 4 GB): medidas de todas as quatro referências. São só números e o perfil público, sem áudio.
- `../reference_accuracy_*.json`: precisão contra gabarito em 10 músicas sintéticas, geradas pelo próprio motor (sem direitos de terceiros).
- MP3 das caixas geradas **só das referências CC BY**: Vibe Ace e Slow Motion Dream. Atribuição obrigatória (acima).
- As caixas derivadas de "Let's Go Fishin'" (licença conflitante, possivelmente NC-SA) e de "Choice" (NC) **não foram versionadas**. Foram entregues à parte, só para avaliação de escuta, sem uso comercial.

As caixas são obras novas, ressintetizadas com os instrumentos da biblioteca. Mesmo assim, elas herdam características (grade de bateria, acordes, forma) das músicas acima. Por isso a atribuição acompanha os arquivos.
