# IbraGest — installation hors ligne sur Windows (à lancer en administrateur).
# Installe : MongoDB local (service), Node.js portable, l'application et l'agent de synchronisation
# (tâches planifiées au démarrage), puis copie les données actuelles depuis Atlas.
$ErrorActionPreference = "Stop"
$Root     = "C:\IbraGest"
$NodeVer  = "20.18.1"
$MongoVer = "8.0.4"
$Src      = $PSScriptRoot

if (-not ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
  Write-Host "Relancez ce script en tant qu'administrateur." -ForegroundColor Red; exit 1
}
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
New-Item -ItemType Directory -Force -Path $Root, "$Root\data", "$Root\logs" | Out-Null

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
