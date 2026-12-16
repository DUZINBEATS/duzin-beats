# Roda TODOS os testes e verificações. Para no primeiro erro.
$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
Set-Location "$root\backend"
Write-Host "== Backend: testes ==" -ForegroundColor Cyan
& .\.venv\Scripts\python.exe -m pytest -q
Write-Host "== Backend: lint e auditoria de dependências ==" -ForegroundColor Cyan
& .\.venv\Scripts\python.exe -m ruff check app
& .\.venv\Scripts\python.exe -m pip_audit -r requirements.txt
Set-Location "$root\frontend"
Write-Host "== Frontend: tipos, lint, testes e build ==" -ForegroundColor Cyan
npm run typecheck; npm run lint; npm test; npm run build; npm audit --omit=dev
Write-Host "`nTudo passou." -ForegroundColor Green
