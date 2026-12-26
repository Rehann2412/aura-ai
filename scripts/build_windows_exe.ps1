# One-click Windows Installer builder for Aura AI
# Usage: powershell -ExecutionPolicy Bypass -File scripts/build_windows_exe.ps1
$ErrorActionPreference = "Stop"

Write-Host "[1/4] Checking PyInstaller..." -ForegroundColor Cyan
python -m PyInstaller --version 2>$null
if ($LASTEXITCODE -ne 0) {
    pip install pyinstaller
}

Write-Host "[2/4] Building React/Vite frontend (dist/)..." -ForegroundColor Cyan
npm run build

Write-Host "[3/4] Freezing Python backend (build/backend_dist/aura-backend.exe)..." -ForegroundColor Cyan
python -m PyInstaller --noconfirm --workpath build/backend_work --distpath build/backend_dist aura-backend.spec
if ($LASTEXITCODE -ne 0 -or -not (Test-Path "build/backend_dist/aura-backend.exe")) {
    throw "PyInstaller failed to produce build/backend_dist/aura-backend.exe"
}

Write-Host "[4/4] Packaging Windows NSIS installer (release/Aura AI Setup *.exe)..." -ForegroundColor Cyan
npx --yes electron-builder --win nsis
if ($LASTEXITCODE -ne 0) {
    throw "electron-builder failed"
}

Write-Host "`nDone! Check the release/ folder for your Aura AI Windows Setup .exe." -ForegroundColor Green
