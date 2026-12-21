$localTools = Join-Path $PSScriptRoot '../.local'
if (!(Test-Path (Join-Path $localTools 'cargo/bin/cargo.exe'))) {
    throw 'Local Rust toolchain missing. Follow README setup.'
}
$env:CARGO_HOME = Join-Path $localTools 'cargo'
$env:RUSTUP_HOME = Join-Path $localTools 'rustup'
$env:Path = "$env:CARGO_HOME\bin;$localTools;$env:Path"
$env:CARGO_TARGET_X86_64_PC_WINDOWS_GNU_RUSTFLAGS = '-C linker=rust-lld -C linker-flavor=ld.lld'
