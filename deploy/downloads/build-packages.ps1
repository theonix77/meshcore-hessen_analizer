# Baut drei Frontend-ZIPs und optional zwei Go-Backend-ZIPs aus demselben Quellstand.
# Windows-Beispiel: powershell -ExecutionPolicy Bypass -File .\deploy\downloads\build-packages.ps1 -FrontendOnly
[CmdletBinding()]
param([string]$SourceCommit = "", [switch]$FrontendOnly)
$ErrorActionPreference = "Stop"
Set-StrictMode -Version Latest
$root = (Resolve-Path (Join-Path $PSScriptRoot "../..")).Path
$out = Join-Path $root "release-assets"
$stage = Join-Path $out "_stage"
function Run([string]$exe, [string[]]$arguments) {
  & $exe @arguments
  if ($LASTEXITCODE -ne 0) { throw "$exe fehlgeschlagen mit Code $LASTEXITCODE" }
}
function Build-Xampp([string]$folder, [string]$zipName) {
  $env:ANALYZER_XAMPP_FOLDER = $folder
  Run $npm @("run", "build", "--", "--mode", "xampp")
  $dist = Join-Path $root "dist"
  if (!(Test-Path (Join-Path $dist "index.html")) -or !(Test-Path (Join-Path $dist "assets"))) {
    throw "XAMPP-Build unvollstaendig"
  }
  $html = [IO.File]::ReadAllText((Join-Path $dist "index.html"))
  $base = "/" + $folder + "/assets/"
  $urlbase = "/" + [uri]::EscapeDataString($folder) + "/assets/"
  if (!$html.Contains($base) -and !$html.Contains($urlbase)) {
    throw "Falscher Asset-Basispfad fuer XAMPP: $folder"
  }
  $target = Join-Path $stage $folder
  New-Item -ItemType Directory -Force -Path $target | Out-Null
  Copy-Item -Path (Join-Path $dist "*") -Destination $target -Recurse -Force
  Compress-Archive -LiteralPath $target -DestinationPath (Join-Path $out $zipName) -CompressionLevel Optimal -Force
}
function Build-Backend([string]$os, [string]$zipName, [string]$executable) {
  $dir = Join-Path $stage ("backend-" + $os)
  New-Item -ItemType Directory -Force -Path $dir | Out-Null
  $env:GOOS = $os
  $env:GOARCH = "amd64"
  $env:CGO_ENABLED = "0"
  Push-Location (Join-Path $root "backend")
  try { Run "go" @("build", "-trimpath", "-o", (Join-Path $dir $executable), ".") }
  finally { Pop-Location }
  Copy-Item -LiteralPath (Join-Path $root "backend/.env.example") -Destination (Join-Path $dir "env.example")
  Compress-Archive -LiteralPath $dir -DestinationPath (Join-Path $out $zipName) -CompressionLevel Optimal -Force
}
Push-Location $root
try {
  $npm = if ($env:OS -eq "Windows_NT") { "npm.cmd" } else { "npm" }
  $version = & node -p "process.versions.node.split('.')[0]"
  if ($LASTEXITCODE -ne 0 -or [int]$version -ne 24) { throw "Node.js 24 ist erforderlich" }
  New-Item -ItemType Directory -Force -Path $out | Out-Null
  if (Test-Path $stage) { Remove-Item -LiteralPath $stage -Recurse -Force }
  New-Item -ItemType Directory -Force -Path $stage | Out-Null
  if (!$SourceCommit -and (Test-Path ".git")) { $SourceCommit = (& git rev-parse HEAD).Trim() }
  if (!$SourceCommit -and ((Split-Path $root -Leaf) -match "([0-9a-f]{40})$")) {
    $SourceCommit = $Matches[1]
  }
  if (!$SourceCommit) { $SourceCommit = "unbekannt" }
  if ($SourceCommit -ne "unbekannt" -and $SourceCommit -notmatch "^[0-9a-f]{40}$") {
    throw "Ungueltige Quellcommit-Angabe"
  }
  Run $npm @("ci")
  Build-Xampp "meshcore-analyzer" "MeshCore-Analyzer-XAMPP-Standard.zip"
  Build-Xampp "MeshCore Hessen Analizer" "MeshCore-Analyzer-XAMPP-Bestehender-Ordner.zip"
  Remove-Item Env:ANALYZER_XAMPP_FOLDER -ErrorAction SilentlyContinue
  Run $npm @("run", "build")
  $dist = Join-Path $root "dist"
  if (!(Test-Path (Join-Path $dist "index.html")) -or !(Test-Path (Join-Path $dist "assets"))) {
    throw "KeyHelp-Build unvollstaendig"
  }
  Compress-Archive -Path (Join-Path $dist "*") -DestinationPath (Join-Path $out "MeshCore-Analyzer-KeyHelp-Frontend.zip") -CompressionLevel Optimal -Force
  if (!$FrontendOnly) {
    if (!(Get-Command go -ErrorAction SilentlyContinue)) { throw "Go fehlt; ggf. -FrontendOnly verwenden" }
    Build-Backend "linux" "MeshCore-Analyzer-Backend-Linux-amd64.zip" "analyzer"
    Build-Backend "windows" "MeshCore-Analyzer-Backend-Windows-amd64.zip" "analyzer.exe"
  }
  @(
    "MeshCore Hessen Analyzer R1 - NICHT ABGENOMMENE ENTWICKLUNGSPAKETE",
    "Quellcommit: $SourceCommit",
    "XAMPP Standard: ZIP nach C:\xampp\htdocs entpacken, URL http://localhost/meshcore-analyzer/",
    "XAMPP bisheriger Ordner: ZIP nach C:\xampp\htdocs entpacken, URL http://localhost/MeshCore%20Hessen%20Analizer/",
    "KeyHelp: Frontend-ZIP-Inhalt nur in den Webroot einer eigenen Analyzer-Subdomain entpacken.",
    "Backend: niemals in htdocs/Webroot entpacken; benoetigt getrennte DB, sichere Konfiguration und Proxy.",
    "Ohne Go-Backend funktionieren nur browserlokale Funktionen.",
    "Anleitung: docs/DOWNLOADS_R1.md im GitHub-Repository",
    "Keine R1-Freigabe ohne Gesamt- und Hardwareabnahme."
  ) | Set-Content -LiteralPath (Join-Path $out "BITTE-LESEN.txt") -Encoding UTF8
  $checks = @(Get-ChildItem -LiteralPath $out -Filter "*.zip" -File | Sort-Object Name | ForEach-Object {
    "$((Get-FileHash $_.FullName -Algorithm SHA256).Hash.ToLowerInvariant())  $($_.Name)"
  })
  [IO.File]::WriteAllLines((Join-Path $out "SHA256SUMS.txt"), [string[]]$checks, [Text.Encoding]::ASCII)
  Get-ChildItem -LiteralPath $out -File | Select-Object Name, Length
}
finally {
  Remove-Item Env:ANALYZER_XAMPP_FOLDER -ErrorAction SilentlyContinue
  Remove-Item Env:GOOS -ErrorAction SilentlyContinue
  Remove-Item Env:GOARCH -ErrorAction SilentlyContinue
  Remove-Item Env:CGO_ENABLED -ErrorAction SilentlyContinue
  Pop-Location
}