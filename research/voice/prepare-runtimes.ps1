param(
  [Parameter(Mandatory)]
  [ValidateSet('piper-1.9.1', 'supertonic-1.3.1', 'sherpa-2.0.4', 'omnivoice-0.2.1')]
  [string]$Runtime
)
$ErrorActionPreference = 'Stop'
$root = & node (Join-Path $PSScriptRoot 'storage.mjs') --print-root
if ($LASTEXITCODE -ne 0 -or -not $root) { throw 'Research data root could not be resolved.' }
$folder = Join-Path $root "runtimes/$Runtime"
$python = Join-Path $folder 'Scripts/python.exe'
if (-not (Test-Path -LiteralPath $python)) {
  if ($Runtime -eq 'omnivoice-0.2.1') { & py -3.12 -m venv $folder }
  else { & python -m venv $folder }
  if ($LASTEXITCODE -ne 0) { throw "Failed to create the isolated $Runtime environment." }
}
$env:PIP_CACHE_DIR = Join-Path $folder 'pip-cache'
$argsForPip = @('-m', 'pip', 'install', '--disable-pip-version-check', '--only-binary=:all:', '--require-hashes',
    '--report', (Join-Path $folder 'installation.json'), '-r', (Join-Path $PSScriptRoot "$Runtime.txt"))
if (Test-Path -LiteralPath (Join-Path $folder 'installation.json')) {
  $argsForPip[-3] = (Join-Path $folder 'recheck-installation.json')
}
& $python @argsForPip
if ($LASTEXITCODE -ne 0) { throw "Failed to provision $Runtime from its pinned Windows wheels." }
