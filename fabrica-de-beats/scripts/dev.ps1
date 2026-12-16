# Abre o backend (Flask) e o frontend (Vite) em duas janelas. Acesse http://localhost:5173
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
docker compose -f "$root\docker-compose.yml" up -d db redis
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$root\backend'; .\.venv\Scripts\python.exe run.py"
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location '$root\frontend'; npm run dev"
Write-Host "Abrindo... Quando as duas janelas mostrarem 'Running'/'ready', acesse http://localhost:5173" -ForegroundColor Green
