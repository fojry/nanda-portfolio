$ffmpeg = 'C:\Users\ASUS\AppData\Local\Microsoft\WinGet\Packages\BtbN.FFmpeg.GPL.5.1_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-n5.1.6-16-g6e63e49496-win64-gpl-5.1\bin\ffmpeg.exe'
$projectRoot = 'D:\Porto Nanda\projects'
$logFile = 'D:\Porto Nanda\webm-conversion.log'

Get-ChildItem -LiteralPath $projectRoot -File -Recurse -Filter '*.mp4' | ForEach-Object {
  $outputFile = Join-Path $_.DirectoryName ($_.BaseName + '.webm')
  # File WebM yang belum selesai (misalnya proses sebelumnya terhenti)
  # akan ditimpa kembali oleh FFmpeg lewat opsi -y.

  "START $($_.FullName)" | Add-Content -LiteralPath $logFile
  & $ffmpeg -hide_banner -loglevel error -nostdin -y -i $_.FullName -map 0:v:0 -map 0:a? -c:v libvpx-vp9 -crf 18 -b:v 0 -row-mt 1 -tile-columns 2 -cpu-used 2 -c:a libopus -b:a 160k $outputFile 2>&1 | Add-Content -LiteralPath $logFile
  if ($LASTEXITCODE -eq 0) {
    "DONE  $outputFile" | Add-Content -LiteralPath $logFile
  } else {
    "FAIL  $($_.FullName)" | Add-Content -LiteralPath $logFile
  }
}
