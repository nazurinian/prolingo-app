$ErrorActionPreference = 'Stop'
$root = & node (Join-Path $PSScriptRoot 'storage.mjs') --print-root
if ($LASTEXITCODE -ne 0 -or -not $root) { throw 'Research data root could not be resolved.' }
$modules = @{
  'piper-1.9.1' = 'piper_tts'
  'sherpa-2.0.4' = 'sherpa_onnx'
  'supertonic-1.3.1' = 'supertonic'
  'omnivoice-0.2.1' = 'omnivoice, torch'
}
foreach ($name in ($modules.Keys | Sort-Object)) {
  $folder = Join-Path $root "runtimes/$name"
  $config = Join-Path $folder 'pyvenv.cfg'
  if (-not (Test-Path -LiteralPath $config)) { continue }
  $match = Select-String -LiteralPath $config -Pattern '^executable\s*=\s*(.+)$' | Select-Object -First 1
  $base = if ($match) { $match.Matches[0].Groups[1].Value.Trim() }
  if (-not $base -or -not (Test-Path -LiteralPath $base -PathType Leaf)) { throw "Base Python is unavailable for $name." }
  & $base -I -m venv --upgrade --without-pip $folder
  if ($LASTEXITCODE -ne 0) { throw "Could not repair $name." }
  $python = Join-Path $folder 'Scripts/python.exe'
  $moduleChecks = ($modules[$name] -split ', ' | ForEach-Object { "assert pathlib.Path($_.__file__).is_relative_to(sys.prefix)" }) -join '; '
  $check = "import sys, pathlib; import $($modules[$name]); assert pathlib.Path(sys.prefix).samefile(sys.argv[1]); $moduleChecks"
  & $python -I -c $check $folder
  if ($LASTEXITCODE -ne 0) { throw "Runtime import or relocation failed for $name." }
  "Verified relocated $name"
}
