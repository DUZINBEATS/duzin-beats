# Instala tudo para desenvolvimento no Windows (PowerShell). NÃO foi executado no ambiente de construção (sem PowerShell lá):
# se algo falhar, copie a mensagem e peça ajuda — o script para no primeiro erro e diz o que falta.
$ErrorActionPreference = "Stop"
function Need($cmd, $hint) {
  if (-not (Get-Command $cmd -ErrorAction SilentlyContinue)) { Write-Host "FALTA: $cmd. $hint" -ForegroundColor Red; exit 1 }
}
Need python "Instale o Python 3.12 em https://www.python.org/downloads/ e marque 'Add python.exe to PATH'."
Need node   "Instale o Node.js 22 LTS em https://nodejs.org/."
Need docker "Instale o Docker Desktop em https://www.docker.com/products/docker-desktop/ e deixe-o ABERTO."
if (-not (Get-Command ffmpeg -ErrorAction SilentlyContinue)) { Write-Host "AVISO: ffmpeg não encontrado. A exportação MP3 não vai funcionar (WAV, MIDI e stems funcionam). Instale em https://ffmpeg.org/download.html e coloque no PATH." -ForegroundColor Yellow }

$root = Split-Path -Parent $PSScriptRoot
Set-Location $root
Write-Host "1/5 Subindo PostgreSQL e Redis (Docker)..." -ForegroundColor Cyan
docker compose up -d db redis

Set-Location "$root\backend"
Write-Host "2/5 Criando ambiente Python e instalando dependências..." -ForegroundColor Cyan
if (-not (Test-Path ".venv")) { python -m venv .venv }
& .\.venv\Scripts\python.exe -m pip install --upgrade pip
& .\.venv\Scripts\python.exe -m pip install -r requirements-dev.txt
# Basic Pitch (transcrição de notas da referência) sem as dependências declaradas, que puxariam o TensorFlow.
& .\.venv\Scripts\python.exe -m pip install --no-deps basic-pitch==0.4.0

Write-Host "3/5 Configurando o arquivo .env (segredos gerados automaticamente)..." -ForegroundColor Cyan
if (-not (Test-Path ".env")) {
  Copy-Item ".env.example" ".env"
  $lines = Get-Content ".env" | ForEach-Object {
    if ($_ -match '^(SECRET_KEY|JWT_SECRET_KEY|CSRF_SECRET)=$') { $s = & .\.venv\Scripts\python.exe -c "import secrets; print(secrets.token_urlsafe(64))"; "$($Matches[1])=$s" } else { $_ }
  }
  Set-Content ".env" $lines -Encoding UTF8
}

$owner = Read-Host "Seu e-mail de PROPRIETÁRIO (único administrador; deixe vazio para pular)"
if ($owner) {
  $lines = Get-Content ".env" | ForEach-Object { if ($_ -match '^OWNER_EMAIL=') { "OWNER_EMAIL=$owner" } else { $_ } }
  Set-Content ".env" $lines -Encoding UTF8
}
Write-Host "4/5 Criando as tabelas do banco (migrações)..." -ForegroundColor Cyan
$ok = $false
for ($i = 1; $i -le 12 -and -not $ok; $i++) {
  & .\.venv\Scripts\flask.exe --app run db upgrade
  if ($LASTEXITCODE -eq 0) { $ok = $true } else { Write-Host "Banco ainda iniciando... tentativa $i/12"; Start-Sleep -Seconds 4 }
}
if (-not $ok) { Write-Host "Não foi possível migrar o banco. Veja se o Docker Desktop está aberto: docker compose ps" -ForegroundColor Red; exit 1 }

if ($owner) {
  Write-Host "Criando a conta do proprietário (o comando pede nome de usuário e uma senha forte)..." -ForegroundColor Cyan
  & .\.venv\Scripts\flask.exe --app run create-admin --email $owner
}
Write-Host "Baixando o modelo de separação de voz (Spleeter 4 stems, licença MIT; 146 MB, só na primeira vez)..." -ForegroundColor Cyan
& .\.venv\Scripts\flask.exe --app run prepare-models
if ($LASTEXITCODE -ne 0) { Write-Host "AVISO: o modelo não foi baixado. A análise funciona, mas SEM separar a voz. Tente depois: cd backend; .\.venv\Scripts\flask.exe --app run prepare-models" -ForegroundColor Yellow }
Write-Host "5/5 Instalando o frontend..." -ForegroundColor Cyan
Set-Location "$root\frontend"
npm install
Write-Host "`nPronto! Rode: .\scripts\dev.ps1" -ForegroundColor Green
