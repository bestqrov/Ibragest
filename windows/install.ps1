# IbraGest — installation hors ligne sur Windows (à lancer en administrateur).
# Installe : MongoDB local (service), Node.js portable, l'application et l'agent de synchronisation
# (tâches planifiées au démarrage), puis copie les données actuelles depuis Atlas.
#
# Deux façons de l'utiliser :
#  - dossier dist\IbraGest-Windows (build.ps1 / build.sh) : l'application est à côté, dans app\ ;
#  - fichier IbraGest-Installation.cmd téléchargé depuis le site : -Url et -Token, l'application et
#    sa configuration sont téléchargées depuis le site (jeton valable 2 heures, une seule fois).
param([string]$Url = "", [string]$Token = "")
$ErrorActionPreference = "Stop"
$ProgressPreference    = "SilentlyContinue" # la barre de progression ralentit énormément les téléchargements
$Root     = "C:\IbraGest"
$NodeVer  = "20.18.1"
$Src      = $PSScriptRoot

if (-not ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
  Write-Host "Relancez ce script en tant qu'administrateur." -ForegroundColor Red; exit 1
}
# Node 20 et MongoDB exigent Windows 10 / 11 en 64 bits.
if (-not [Environment]::Is64BitOperatingSystem -or [Environment]::OSVersion.Version.Major -lt 10) {
  Write-Host "IbraGest hors ligne demande Windows 10 ou 11 en 64 bits. Ce PC : $((Get-CimInstance Win32_OperatingSystem).Caption), $(if ([Environment]::Is64BitOperatingSystem) { '64' } else { '32' }) bits." -ForegroundColor Red
  exit 1
}

# MongoDB 5 et plus exigent les instructions AVX du processeur (absentes des processeurs d'avant 2011,
# ex. Core 2 Duo, i3 / i5 / i7 de 1re génération). Sans AVX : MongoDB 4.4, la plus récente qui s'en passe
# (et la plus ancienne acceptée par l'application). Le choix n'est fait qu'à la première installation :
# les fichiers de données d'une version ne s'ouvrent pas avec l'autre.
Add-Type -Namespace IbraGest -Name Cpu -MemberDefinition '[DllImport("kernel32.dll")] public static extern bool IsProcessorFeaturePresent(uint feature);'
$HasAvx = $false
try { $HasAvx = [IbraGest.Cpu]::IsProcessorFeaturePresent(39) } catch { } # 39 = PF_AVX_INSTRUCTIONS_AVAILABLE
$MongoVer = if ($HasAvx) { "8.0.4" } else { "4.4.29" }
$cpu = (Get-CimInstance Win32_Processor | Select-Object -First 1).Name
Write-Host "Processeur : $cpu ; AVX : $(if ($HasAvx) { 'oui' } else { 'non' }) ; MongoDB $MongoVer"
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
New-Item -ItemType Directory -Force -Path $Root, "$Root\data", "$Root\logs" | Out-Null

# 0. Installation depuis le site : téléchargement de l'application
if ($Url) {
  $Src = Join-Path $env:TEMP "ibragest-setup"
  if (Test-Path $Src) { Remove-Item $Src -Recurse -Force }
  New-Item -ItemType Directory -Force -Path "$Src\app" | Out-Null
  Write-Host "Téléchargement de l'application depuis $Url ..."
  try { Invoke-WebRequest "$Url/api/install/bundle?token=$Token" -OutFile "$Src\app.tar.gz" -UseBasicParsing }
  catch { Write-Host "Téléchargement refusé ou interrompu ($($_.Exception.Message)). Le fichier d'installation n'est valable que 2 heures : téléchargez-en un nouveau depuis IbraGest." -ForegroundColor Red; exit 1 }
  & "$env:SystemRoot\System32\tar.exe" -xzf "$Src\app.tar.gz" -C "$Src\app"
  if ($LASTEXITCODE -ne 0 -or -not (Test-Path "$Src\app\server.js")) { Write-Host "Archive de l'application illisible." -ForegroundColor Red; exit 1 }
  Remove-Item "$Src\app.tar.gz" -Force
}

function Get-Zip($url, $dest) {
  $zip = "$env:TEMP\$(Split-Path $url -Leaf)"
  Write-Host "Téléchargement $url"
  Invoke-WebRequest $url -OutFile $zip -UseBasicParsing
  Expand-Archive $zip -DestinationPath "$env:TEMP\ibg-x" -Force
  $inner = Get-ChildItem "$env:TEMP\ibg-x" | Select-Object -First 1
  if (Test-Path $dest) { Remove-Item $dest -Recurse -Force }
  Move-Item $inner.FullName $dest
  Remove-Item "$env:TEMP\ibg-x" -Recurse -Force -ErrorAction SilentlyContinue
}

# 1. Node.js portable
if (-not (Test-Path "$Root\node\node.exe")) { Get-Zip "https://nodejs.org/dist/v$NodeVer/node-v$NodeVer-win-x64.zip" "$Root\node" }
$Node = "$Root\node\node.exe"

# 2. MongoDB (service Windows, replica set rs0, accessible uniquement depuis ce PC)
if (-not (Test-Path "$Root\mongodb\bin\mongod.exe")) { Get-Zip "https://fastdl.mongodb.org/windows/mongodb-windows-x86_64-$MongoVer.zip" "$Root\mongodb" }
else { Write-Host "MongoDB déjà installé : $(& "$Root\mongodb\bin\mongod.exe" --version | Select-Object -First 1) (gardé)" }
@"
storage:
  dbPath: $Root\data
systemLog:
  destination: file
  path: $Root\logs\mongod.log
  logAppend: true
net:
  bindIp: 127.0.0.1
  port: 27017
replication:
  replSetName: rs0
  oplogSizeMB: 2048
"@ | Set-Content "$Root\mongod.cfg" -Encoding ASCII
if (-not (Get-Service MongoDB -ErrorAction SilentlyContinue)) {
  & "$Root\mongodb\bin\mongod.exe" --config "$Root\mongod.cfg" --install --serviceName MongoDB --serviceDisplayName "MongoDB (IbraGest)"
  sc.exe config MongoDB start= auto | Out-Null
  sc.exe failure MongoDB reset= 0 actions= restart/5000/restart/5000/restart/5000 | Out-Null
}
Start-Service MongoDB

# 3. Application (arrêter l'ancienne version si mise à jour)
Get-ScheduledTask -TaskName "IbraGest*" -ErrorAction SilentlyContinue | Stop-ScheduledTask -ErrorAction SilentlyContinue
Get-Process node -ErrorAction SilentlyContinue | Where-Object { $_.Path -eq $Node } | Stop-Process -Force
$keepEnv = Test-Path "$Root\app\.env"
if ($keepEnv) { Copy-Item "$Root\app\.env" "$env:TEMP\ibragest.env" -Force }
if (Test-Path "$Root\app") { Remove-Item "$Root\app" -Recurse -Force }
Copy-Item "$Src\app" "$Root\app" -Recurse
if ($keepEnv) { Copy-Item "$env:TEMP\ibragest.env" "$Root\app\.env" -Force }
elseif ($Url) {
  # Configuration (identifiants Atlas) : le jeton est consommé et ce PC devient le PC du magasin.
  $body = @{ token = $Token; device = $env:COMPUTERNAME } | ConvertTo-Json
  try { $r = Invoke-RestMethod "$Url/api/install/env" -Method Post -ContentType "application/json" -Body $body }
  catch {
    $code = $_.Exception.Response.StatusCode.value__
    if ($code -eq 409) { Write-Host "Un autre PC est déjà installé pour ce magasin. Libérez-le d'abord dans IbraGest (Accueil, encadré Installation), puis recommencez." -ForegroundColor Red }
    else { Write-Host "Configuration refusée ($($_.Exception.Message)). Téléchargez un nouveau fichier d'installation depuis IbraGest." -ForegroundColor Red }
    exit 1
  }
  [IO.File]::WriteAllText("$Root\app\.env", $r.env, (New-Object Text.UTF8Encoding($false)))
}
if (-not (Test-Path "$Root\app\.env")) { Write-Host "Configuration (.env) absente : installation impossible." -ForegroundColor Red; exit 1 }

Push-Location "$Root\app"
& $Node rs-init.mjs
$first = -not (Test-Path "$Root\installed.flag")
if ($first) {
  Write-Host "Copie des données depuis Atlas (internet nécessaire pour cette étape)..."
  & $Node sync-agent.mjs --init-from-atlas
  if ($LASTEXITCODE -ne 0) { Write-Host "Échec de la copie depuis Atlas. Vérifiez internet et relancez install.ps1." -ForegroundColor Red; exit 1 }
  New-Item "$Root\installed.flag" -ItemType File | Out-Null
}
Pop-Location

# 4. Tâches planifiées : application + agent de synchro, au démarrage, relancées si elles s'arrêtent
function Register-IbgTask($name, $script, $log) {
  $a = New-ScheduledTaskAction -Execute "cmd.exe" -Argument "/c `"`"$Node`" $script >> `"$Root\logs\$log`" 2>&1`"" -WorkingDirectory "$Root\app"
  $t = New-ScheduledTaskTrigger -AtStartup
  $s = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit ([TimeSpan]::Zero) -RestartCount 999 -RestartInterval (New-TimeSpan -Minutes 1) -StartWhenAvailable
  $p = New-ScheduledTaskPrincipal -UserId "SYSTEM" -LogonType ServiceAccount -RunLevel Highest
  Register-ScheduledTask -TaskName $name -Action $a -Trigger $t -Settings $s -Principal $p -Force | Out-Null
  Start-ScheduledTask -TaskName $name
}
Register-IbgTask "IbraGest App"  "start-app.mjs"  "app.log"
Register-IbgTask "IbraGest Sync" "sync-agent.mjs" "sync.log"

# 5. Raccourci bureau (fenêtre application via Edge / Chrome)
$browser = @("${env:ProgramFiles}\Google\Chrome\Application\chrome.exe", "${env:ProgramFiles(x86)}\Google\Chrome\Application\chrome.exe", "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
$sh = (New-Object -ComObject WScript.Shell).CreateShortcut("$env:PUBLIC\Desktop\IbraGest.lnk")
$sh.TargetPath = $browser
$sh.Arguments = "--app=http://localhost:3000"
if (Test-Path "$Root\app\public\favicon.ico") { $sh.IconLocation = "$Root\app\public\favicon.ico" }
$sh.Save()

Write-Host ""
Write-Host "IbraGest installé. Ouvrez l'icône IbraGest sur le bureau (http://localhost:3000)." -ForegroundColor Green
