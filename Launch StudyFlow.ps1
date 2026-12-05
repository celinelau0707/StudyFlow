# Ensures the local server is running, then opens StudyFlow at http://127.0.0.1
# (a normal web origin, so browser/Windows notifications are allowed).
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$port = 47873
$url = "http://127.0.0.1:$port/index.html"

function Test-Server {
  try {
    $c = New-Object System.Net.Sockets.TcpClient
    $c.Connect('127.0.0.1', $port)
    $c.Close()
    return $true
  } catch { return $false }
}

if (-not (Test-Server)) {
  $server = Join-Path $root 'StudyFlow Server.ps1'
  Start-Process -FilePath 'powershell.exe' -ArgumentList @('-NoProfile','-ExecutionPolicy','Bypass','-WindowStyle','Hidden','-File', ('"' + $server + '"')) -WindowStyle Hidden
  for ($i = 0; $i -lt 40 -and -not (Test-Server); $i++) { Start-Sleep -Milliseconds 150 }
}

$browsers = @()
$roots = @($env:ProgramFiles, ${env:ProgramFiles(x86)}, $env:LOCALAPPDATA) | Where-Object { $_ }
foreach ($base in $roots) {
  $browsers += Join-Path $base 'Microsoft\Edge\Application\msedge.exe'
  $browsers += Join-Path $base 'Google\Chrome\Application\chrome.exe'
}
$browser = $browsers | Where-Object { Test-Path -LiteralPath $_ } | Select-Object -First 1

if (Test-Server) {
  if ($browser) {
    Start-Process -FilePath $browser -ArgumentList @("--app=$url", '--window-size=1500,970')
  } else {
    Start-Process $url
  }
} else {
  # If the server cannot start for any reason, fall back to the local-file version
  # so StudyFlow still opens and your data is still there.
  $fallback = Join-Path $root 'Open StudyFlow (local file).bat'
  if (Test-Path -LiteralPath $fallback) { Start-Process -FilePath $fallback -WindowStyle Hidden }
  else { Start-Process (Join-Path $root 'index.html') }
}
