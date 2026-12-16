@echo off
rem IbraGest - fiche du PC du magasin (Windows 7 et plus).
rem Double-clic : cree IbraGest-PC.txt sur le bureau et l'ouvre. A renvoyer au developpeur.
rem Sert a choisir la facon d'installer le mode hors ligne (64 bits, memoire, processeur).
setlocal
set "OUT=%USERPROFILE%\Desktop\IbraGest-PC.txt"
(
  echo IbraGest - fiche du PC
  echo Date : %DATE% %TIME%
  echo.
  echo === Systeme ===
  wmic os get Caption,Version,OSArchitecture,ServicePackMajorVersion /value | more
  echo === Processeur ===
  wmic cpu get Name,Manufacturer,NumberOfCores,NumberOfLogicalProcessors,AddressWidth,MaxClockSpeed /value | more
  echo === Memoire RAM en octets ===
  wmic computersystem get Manufacturer,Model,TotalPhysicalMemory /value | more
  echo === Disques : taille et espace libre en octets ===
  wmic logicaldisk where DriveType=3 get DeviceID,Size,FreeSpace /value | more
  echo === Carte mere / BIOS ===
  wmic baseboard get Manufacturer,Product /value | more
  wmic bios get SMBIOSBIOSVersion,ReleaseDate /value | more
  echo === Chrome ===
  reg query "HKLM\Software\Google\Chrome\BLBeacon" /v version 2>nul
  reg query "HKCU\Software\Google\Chrome\BLBeacon" /v version 2>nul
  reg query "HKLM\Software\Wow6432Node\Google\Update\Clients\{8A69D345-D564-463c-AFF1-A69D9E530F96}" /v pv 2>nul
  echo === PowerShell ===
  reg query "HKLM\Software\Microsoft\PowerShell\3\PowerShellEngine" /v PowerShellVersion 2>nul
  reg query "HKLM\Software\Microsoft\PowerShell\1\PowerShellEngine" /v PowerShellVersion 2>nul
) > "%OUT%" 2>&1
start "" notepad "%OUT%"
endlocal
