# IbraGest — construit le dossier d'installation Windows (dist\IbraGest-Windows) depuis un PC Windows.
# Équivalent de build.sh, sans bash.
#
#   powershell -ExecutionPolicy Bypass -File windows\build.ps1                 → base du .env.local (client réel)
#   powershell -ExecutionPolicy Bypass -File windows\build.ps1 -Db ibragest_test → base d'essai
#
# ATTENTION : le PC installé devient la référence et l'agent recopie sa base sur Atlas
# (y compris en supprimant ce qui n'existe pas sur le PC). Pour un essai, toujours -Db ibragest_test,
# préparée avec : node tools\copy-db.mjs ibragest ibragest_test
param([string]$Db = "")
$ErrorActionPreference = "Stop"
Set-Location (Join-Path $PSScriptRoot "..")

if (-not (Test-Path ".env.local")) { throw ".env.local introuvable à la racine du projet (MONGODB_URI, SESSION_SECRET)." }
$envs = @{}
foreach ($line in Get-Content ".env.local") {
  if ($line -match '^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$') { $envs[$Matches[1]] = $Matches[2].Trim('"', "'") }
}
foreach ($k in "MONGODB_URI", "SESSION_SECRET") { if (-not $envs[$k]) { throw "$k manquant dans .env.local" } }
$prod = if ($envs["MONGODB_DB"]) { $envs["MONGODB_DB"] } else { "ibragest" }
if (-not $Db) { $Db = $prod }
if ($Db -eq $prod) { Write-Host "Base : $Db (DONNÉES RÉELLES DU CLIENT)" -ForegroundColor Yellow } else { Write-Host "Base : $Db (essai)" -ForegroundColor Green }

npm run build
if ($LASTEXITCODE -ne 0) { throw "next build a échoué" }

$out = "dist\IbraGest-Windows"
if (Test-Path $out) { Remove-Item $out -Recurse -Force }
New-Item -ItemType Directory -Force -Path "$out\app\.next" | Out-Null
Copy-Item ".next\standalone\*" "$out\app" -Recurse -Force
Copy-Item ".next\static" "$out\app\.next\static" -Recurse
Copy-Item "public" "$out\app\public" -Recurse
if (Test-Path "src\app\favicon.ico") { Copy-Item "src\app\favicon.ico" "$out\app\public\favicon.ico" }
Copy-Item "tools\sync-agent.mjs", "windows\start-app.mjs", "windows\rs-init.mjs" "$out\app\"
Copy-Item "windows\install.ps1", "windows\installer.cmd", "windows\LISEZ-MOI.txt" "$out\"
Remove-Item "$out\app\.env", "$out\app\.env.local" -ErrorAction SilentlyContinue

# .env du PC : base locale + Atlas pour la synchro (UTF-8 sans BOM, lu par start-app.mjs et sync-agent.mjs)
$lines = @(
  "MONGODB_URI=mongodb://127.0.0.1:27017/?replicaSet=rs0",
  "MONGODB_DB=$Db",
  "SESSION_SECRET=$($envs['SESSION_SECRET'])",
  "ATLAS_MONGODB_URI=$($envs['MONGODB_URI'])",
  "SYNC_ENABLED=1",
  "PORT=3000",
  "HOSTNAME=127.0.0.1"
)
[IO.File]::WriteAllLines((Join-Path (Get-Location) "$out\app\.env"), $lines, (New-Object Text.UTF8Encoding($false)))

if (-not (Test-Path "$out\app\node_modules\mongodb")) { throw "mongodb absent du build standalone" }
Write-Host "OK → $out  (contient les identifiants Atlas : ne pas partager)" -ForegroundColor Green
