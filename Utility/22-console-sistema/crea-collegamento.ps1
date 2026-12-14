# Crea sul desktop il collegamento che apre la console del sistema dai sorgenti di questa cartella
# (sempre l'ultima versione del repository, senza ricompilare l'eseguibile).
#
# Uso, una volta:
#   powershell -ExecutionPolicy Bypass -File crea-collegamento.ps1
# Opzioni:
#   -Nome  "Console sistema"                          nome del collegamento
#   -Icona "%SystemRoot%\System32\shell32.dll,15"      file e indice dell'icona (si cambia anche da Proprieta' > Cambia icona)

param(
    [string]$Nome = "SummerBooking - Console sistema",
    [string]$Icona = "%SystemRoot%\System32\shell32.dll,15"
)

$cartella = $PSScriptRoot
$python = Join-Path $cartella ".venv\Scripts\pythonw.exe"

if (-not (Test-Path $python)) {
    Write-Host "Manca l'ambiente Python (.venv): lanciare prima setup.ps1 in questa cartella." -ForegroundColor Red
    exit 1
}

$desktop = [Environment]::GetFolderPath("Desktop")
$percorso = Join-Path $desktop "$Nome.lnk"

$shell = New-Object -ComObject WScript.Shell
$collegamento = $shell.CreateShortcut($percorso)
# pythonw: nessuna finestra della console dietro l'applicazione
$collegamento.TargetPath = $python
$collegamento.Arguments = "main.py"
$collegamento.WorkingDirectory = $cartella
$collegamento.IconLocation = [Environment]::ExpandEnvironmentVariables($Icona)
$collegamento.Description = "Console del sistema SummerBooking (utility 22), dai sorgenti del repository"
$collegamento.Save()

Write-Host "Collegamento creato: $percorso" -ForegroundColor Green
