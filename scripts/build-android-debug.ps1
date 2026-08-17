$ErrorActionPreference = 'Stop'

$projectRoot = Split-Path -Parent $PSScriptRoot
Set-Location $projectRoot

if (-not (Test-Path 'node_modules')) {
  npm.cmd install
}

npx.cmd expo prebuild --platform android --clean --non-interactive

Push-Location 'android'
try {
  .\gradlew.bat assembleDebug
}
finally {
  Pop-Location
}

$apkPath = Join-Path $projectRoot 'android\app\build\outputs\apk\debug\app-debug.apk'
if (-not (Test-Path $apkPath)) {
  throw "Android build completed without producing $apkPath"
}

Write-Host "APK ready: $apkPath"
