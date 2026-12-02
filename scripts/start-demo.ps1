# AIE1101 demo launcher: build, start preview on 4181, open the page.
# Run from anywhere: powershell -ExecutionPolicy Bypass -File scripts\start-demo.ps1
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root

Write-Host '[1/3] Building production bundle...'
cmd /c "npm run build"
if ($LASTEXITCODE -ne 0) { throw 'build failed' }

Write-Host '[2/3] Starting preview on http://127.0.0.1:4181 ...'
Start-Process -FilePath 'cmd.exe' -ArgumentList '/c', 'npm run preview' -WorkingDirectory $root -WindowStyle Minimized
Start-Sleep -Seconds 4

Write-Host '[3/3] Opening the demo page...'
Start-Process 'http://127.0.0.1:4181/'

Write-Host ''
Write-Host 'Demo page opened. Wait until the CAMPUS gate appears, then reload once'
Write-Host 'to warm the shader/texture cache before the presentation.'
