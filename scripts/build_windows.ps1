# Soberana - compilacao no Windows.
# Usa clang++ ou g++ (MinGW) do PATH; ou o zig (https://ziglang.org) via -Zig <caminho do zig.exe>.
#   powershell -File scripts\build_windows.ps1                    # otimizado para esta maquina
#   powershell -File scripts\build_windows.ps1 -Arch x86-64-v3    # AVX2
#   powershell -File scripts\build_windows.ps1 -Arch x86-64-v2    # compativel
param([string]$Arch = 'native', [string]$Out = 'soberana.exe', [string]$Zig = '')
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot
$src = @('main.cpp','position.cpp','evaluate.cpp','tt.cpp','search.cpp','tablebase.cpp') | ForEach-Object { Join-Path $root "src/$_" }
$out = Join-Path $root $Out
if ($Zig) {
    $cpu = if ($Arch -eq 'native') { '-mcpu=native' } else { '-mcpu=' + ($Arch -replace '-', '_') }
    & $Zig c++ -std=c++17 -O3 -DNDEBUG $cpu "-Wl,--stack,16777216" @src -o $out
} else {
    $cxx = @('clang++', 'g++') | Where-Object { Get-Command $_ -ErrorAction SilentlyContinue } | Select-Object -First 1
    if (-not $cxx) { throw 'Nenhum compilador encontrado: instale o LLVM (clang++), o MinGW (g++) ou use -Zig.' }
    $static = if ($cxx -eq 'g++') { @('-static') } else { @() }
    & $cxx -std=c++17 -O3 -DNDEBUG "-march=$Arch" @static "-Wl,--stack,16777216" @src -o $out
}
if ($LASTEXITCODE -ne 0) { throw 'Compilacao falhou.' }
Write-Output $out
