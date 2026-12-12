$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Speech
[Console]::InputEncoding = [Text.UTF8Encoding]::new($false)
[Console]::OutputEncoding = [Text.UTF8Encoding]::new($false)
$engine = [System.Speech.Synthesis.SpeechSynthesizer]::new()
try {
  $engine.SelectVoice('Microsoft Hazel Desktop')
  [Console]::WriteLine('{"ready":true}')
  while ($null -ne ($line = [Console]::ReadLine())) {
    $request = $line | ConvertFrom-Json
    try {
      $stream = [IO.MemoryStream]::new()
      $timer = [Diagnostics.Stopwatch]::StartNew()
      $engine.SetOutputToWaveStream($stream)
      $engine.Speak($request.text)
      $engine.SetOutputToNull()
      $timer.Stop()
      @{ bytes = [Convert]::ToBase64String($stream.ToArray()); inferenceMs = $timer.ElapsedMilliseconds } |
        ConvertTo-Json -Compress | ForEach-Object { [Console]::WriteLine($_) }
    } catch {
      @{ error = $_.Exception.Message } | ConvertTo-Json -Compress | ForEach-Object { [Console]::WriteLine($_) }
    } finally {
      if ($stream) { $stream.Dispose() }
    }
  }
} finally {
  $engine.Dispose()
}
