$ErrorActionPreference = 'Stop'

$repoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $repoRoot

$env:BROWSER = 'none'
$env:CI = ''
$env:NODE_OPTIONS = '--max-old-space-size=2048'

Write-Host 'Starting HUTAO Switch in dev mode...'
Write-Host "Workspace: $repoRoot"
Write-Host 'Frontend changes hot reload automatically. Rust/Tauri changes rebuild the app.'
Write-Host ''

pnpm dev
