$ErrorActionPreference = 'Stop'
$root = if ($env:PROLINGO_VOICE_RESEARCH_DATA) { $env:PROLINGO_VOICE_RESEARCH_DATA }
        else { Join-Path $env:LOCALAPPDATA 'Codex/ProLingo/UniversalVoiceResearch' }
$runtime = New-Item -ItemType Directory -Force (Join-Path $root 'runtimes/laras-0.2.1')
$source = Join-Path $runtime 'source'
$revision = 'abf3b850e5004f7a551bd3577dfed8ee3ff42dad'
$cargoHome = Join-Path $runtime 'cargo'
$rustupHome = Join-Path $runtime 'rustup'
$env:CARGO_HOME = $cargoHome
$env:RUSTUP_HOME = $rustupHome
$cargo = Join-Path $cargoHome 'bin/cargo.exe'
$rustupUrl = 'https://static.rust-lang.org/rustup/dist/x86_64-pc-windows-msvc/rustup-init.exe'
$expectedDigest = '38027d51d69a5d05493627a0634dbea52d6cd793c8f072d2373d3f4163eec7db'
$started = [Diagnostics.Stopwatch]::StartNew()
if (-not (Test-Path -LiteralPath $cargo)) {
  $init = Join-Path $runtime 'rustup-init.exe'
  curl.exe -fsSL --max-time 120 $rustupUrl -o $init
  if ($LASTEXITCODE -ne 0 -or (Get-FileHash $init -Algorithm SHA256).Hash.ToLowerInvariant() -ne $expectedDigest) {
    throw 'The reviewed Rustup bootstrap is unavailable or its digest has changed.'
  }
  & $init -y --no-modify-path --profile minimal --default-host x86_64-pc-windows-msvc --default-toolchain 1.92.0
  if ($LASTEXITCODE -ne 0) { throw 'Rust toolchain setup failed. The Windows MSVC build tools must already be present.' }
}
if (-not (Test-Path -LiteralPath $source)) {
  git clone --no-checkout https://github.com/Urdemonlord/laras-tts $source
  if ($LASTEXITCODE -ne 0) { throw 'Laras source acquisition failed.' }
  git -C $source checkout --detach $revision
  if ($LASTEXITCODE -ne 0) { throw 'The pinned Laras revision is unavailable.' }
}
$actualRevision = git -C $source rev-parse HEAD
$changes = git -C $source status --porcelain
if ($actualRevision -ne $revision -or $changes) { throw 'The dedicated Laras source checkout differs from its pinned revision.' }
& $cargo '+1.92.0' build --manifest-path (Join-Path $source 'Cargo.toml') --locked --release --features onnx --bin laras_onnx
if ($LASTEXITCODE -ne 0) { throw 'The isolated Laras build failed.' }
$destination = New-Item -ItemType Directory -Force (Join-Path $runtime 'bin')
$binary = Join-Path $destination 'laras_onnx.exe'
Copy-Item -LiteralPath (Join-Path $source 'target/release/laras_onnx.exe') -Destination $binary
$size = (Get-Item -LiteralPath $binary).Length
$digest = (Get-FileHash -LiteralPath $binary -Algorithm SHA256).Hash.ToLowerInvariant()
$lock = (Get-FileHash -LiteralPath (Join-Path $source 'Cargo.lock') -Algorithm SHA256).Hash.ToLowerInvariant()
@{
  revision = $revision
  rust = '1.92.0-x86_64-pc-windows-msvc'
  bootstrapSha256 = $expectedDigest
  lockSha256 = $lock
  runtimeBytes = $size
  provisioningBytes = (Get-ChildItem -LiteralPath $runtime -File -Recurse | Measure-Object -Property Length -Sum).Sum
  wallMs = $started.ElapsedMilliseconds
  files = @(,@('bin/laras_onnx.exe', $size, $digest))
} | ConvertTo-Json -Depth 5 | Set-Content -Encoding Ascii (Join-Path $runtime 'installation.json')
