# Creates "Exodus" shortcuts on the Desktop and Start Menu.
# Run: powershell -NoProfile -ExecutionPolicy Bypass -File make-shortcut.ps1
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$packaged = Join-Path $here 'dist\Exodus-win32-x64\Exodus.exe'
$launch = Join-Path $here 'launch.cmd'
$icon = Join-Path $here 'assets\brand\icon.ico'
if (-not (Test-Path $icon)) { $icon = Join-Path $here 'assets\brand\icon-512.png' }
if (-not (Test-Path $icon)) { $icon = Join-Path $env:SystemRoot 'System32\shell32.dll' }

$shell = New-Object -ComObject WScript.Shell

function New-AppShortcut([string]$LinkPath) {
  $shortcut = $shell.CreateShortcut($LinkPath)
  if (Test-Path $packaged) {
    $shortcut.TargetPath = $packaged
  } else {
    $shortcut.TargetPath = Join-Path $env:SystemRoot 'System32\cmd.exe'
    $shortcut.Arguments = '/c "' + $launch + '"'
    $shortcut.WorkingDirectory = $here
    $shortcut.WindowStyle = 7
  }
  $shortcut.Description = 'Exodus UI (unofficial fan-made interface, not a real wallet)'
  $shortcut.IconLocation = $icon + ',0'
  $shortcut.Save()
}

$desktop = [Environment]::GetFolderPath('Desktop')
New-AppShortcut (Join-Path $desktop 'Exodus.lnk')

$startMenu = Join-Path ([Environment]::GetFolderPath('Programs')) 'Exodus.lnk'
New-AppShortcut $startMenu

Write-Output ('Desktop shortcut: ' + (Join-Path $desktop 'Exodus.lnk'))
Write-Output ('Start Menu shortcut: ' + $startMenu)
