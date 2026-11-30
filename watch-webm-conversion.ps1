$ErrorActionPreference = 'SilentlyContinue'
$root = 'D:\Porto Nanda'
$statusPath = Join-Path $root 'webm-conversion-status.json'
$nodePath = (Get-Command node).Source

while ($true) {
  if (-not (Test-Path -LiteralPath $statusPath)) { Start-Sleep -Seconds 10; continue }
  $status = Get-Content -LiteralPath $statusPath -Raw | ConvertFrom-Json
  $finished = (Get-ChildItem (Join-Path $root 'projects') -Recurse -File -Filter '*.webm').Count
  if ($finished -ge $status.total -and -not $status.running) { break }

  $worker = Get-Process -Id $status.pid -ErrorAction SilentlyContinue
  if (-not $worker) {
    $worker = Start-Process -FilePath $nodePath -ArgumentList '"D:\Porto Nanda\convert-webm.cjs"' -WorkingDirectory $root -WindowStyle Hidden -PassThru
  }
  Start-Sleep -Seconds 30
}
