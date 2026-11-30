$statusFile = Join-Path $PSScriptRoot 'webm-conversion-status.json'
$notice = New-Object -ComObject WScript.Shell
while ($true) {
  Start-Sleep -Seconds 30
  try {
    $conversion = Get-Content -LiteralPath $statusFile -Raw | ConvertFrom-Json
  } catch {
    continue
  }
  if (-not $conversion.running) {
    if ($conversion.done -eq $conversion.total -and $conversion.failed.Count -eq 0) {
      $message = "Selesai! Semua $($conversion.total) video telah dikonversi ke WebM dan diperiksa. File asli tetap tersimpan."
      $icon = 64
    } else {
      $message = "Konversi berakhir: $($conversion.done) dari $($conversion.total) video berhasil. Ada $($conversion.failed.Count) video gagal. Lihat webm-conversion-status.json untuk rinciannya."
      $icon = 48
    }
    $null = $notice.Popup($message, 0, 'Konversi Video Portfolio', $icon)
    break
  }
  if (-not (Get-Process -Id $conversion.pid -ErrorAction SilentlyContinue)) {
    $null = $notice.Popup("Proses konversi terhenti. Baru $($conversion.done) dari $($conversion.total) video selesai. File asli tetap aman.", 0, 'Konversi Video Portfolio', 48)
    break
  }
}
