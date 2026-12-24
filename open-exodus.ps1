# Opens Exodus in its own browser app window (used when Electron is not installed).
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$index = Join-Path $here 'index.html'
$url = ([System.Uri]$index).AbsoluteUri

$candidates = @(
  (Join-Path ${env:ProgramFiles(x86)} 'Microsoft\Edge\Application\msedge.exe'),
  (Join-Path $env:ProgramFiles 'Microsoft\Edge\Application\msedge.exe'),
  (Join-Path $env:ProgramFiles 'Google\Chrome\Application\chrome.exe'),
  (Join-Path ${env:ProgramFiles(x86)} 'Google\Chrome\Application\chrome.exe'),
  (Join-Path $env:LocalAppData 'Google\Chrome\Application\chrome.exe')
)
$browser = $candidates | Where-Object { $_ -and (Test-Path $_) } | Select-Object -First 1

if ($browser) {
  $profileDir = Join-Path $env:LocalAppData 'ExodusUI'
  $args = @(
    '--app="' + $url + '"',
    '--user-data-dir="' + $profileDir + '"',
    '--no-first-run',
    '--no-default-browser-check',
    '--window-size=1440,900',
    '--window-position=60,40'
  )
  Start-Process -FilePath $browser -ArgumentList $args
} else {
  Start-Process -FilePath $index
}
Write-Output 'Opened Exodus in app mode.'
