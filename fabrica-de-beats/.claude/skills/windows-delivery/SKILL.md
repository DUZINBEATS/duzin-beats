---
name: windows-delivery
description: Como entregar e documentar a Fábrica de Beats para um proprietário que usa Windows + VS Code e não é programador profissional — comandos PowerShell exatos, instalação de Python/Node/Docker/ffmpeg, variáveis de ambiente, scripts de inicialização e testes, solução de problemas e empacotamento do ZIP. Use sempre que escrever README, instruções de instalação, scripts .ps1, .env.example, relatórios finais ou ao preparar o ZIP, mesmo que o pedido seja só "explica como rodar".
---

# Entrega para Windows

1. Nunca presuma ferramentas instaladas: liste versão exigida (Python 3.12, Node 22 LTS, Git, Docker Desktop, ffmpeg) e como conferir (`python --version`).
2. Todo comando em PowerShell, um por linha, com o que ele faz em uma frase. Mostre a diferença para Linux só quando existir.
3. Ative o ambiente virtual com `.\.venv\Scripts\Activate.ps1`; se bloquear, explique `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.
4. Segredos: gere com `python -c "import secrets; print(secrets.token_urlsafe(64))"`; `.env` nunca vai para o ZIP/Git; `.env.example` só tem nomes e valores fictícios.
5. Scripts prontos em `scripts/` (`setup.ps1`, `dev.ps1`, `test.ps1`): devem falhar com mensagem clara, nunca em silêncio.
6. Inclua "solução de problemas" com os erros reais já vistos (porta ocupada, ffmpeg ausente, Docker parado, política de execução).
7. ZIP: raiz `fabrica-de-beats/`, sem `node_modules`, `.venv`, `__pycache__`, `.env`, `storage/` com dados. Se a pasta de destino já existir, extraia em outra pasta; nunca apague a existente.
8. O relatório final lista o que foi e o que NÃO foi verificado, com os estados oficiais (ver `fabrica-de-beats-engineering`).
