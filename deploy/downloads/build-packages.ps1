# Baut drei Frontend-ZIPs und optional zwei Go-Backend-ZIPs aus demselben Quellstand.
# Windows-Beispiel: powershell -ExecutionPolicy Bypass -File .\deploy\downloads\build-packages.ps1 -FrontendOnly
[CmdletBinding()]
param([string]$SourceCommit = "", [switch]$FrontendOnly)
$ErrorActionPreference = "Stop"
Set-StrictMode -Version Latest
$root = (Resolve-Path (Join-Path $PSScriptRoot "../..")).Path
$out = Join-Path $root "release-assets"
$stage = Join-Path $out "_stage"
# Fresh archives stay separate from the last published set until build succeeds.
$workOut = Join-Path $stage "_publish"
function Run([string]$exe, [string[]]$arguments) {
  Write-Host (">>> " + $exe + " " + ($arguments -join " "))
  & $exe @arguments
  $exitCode = $LASTEXITCODE
  Write-Host "<<< Exitcode $exitCode"
  if ($exitCode -ne 0) { throw "$exe fehlgeschlagen mit Code $exitCode" }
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
  # The optional Apache reverse proxy is required for local Go API/admin access.
  # Include it in BOTH folder variants, but never ship it as active .htaccess.
  # Activation requires the operator's explicit Apache/module/Origin review.
  $proxyExample = Join-Path $root "deploy/xampp/htaccess.example"
  if (!(Test-Path -LiteralPath $proxyExample -PathType Leaf)) {
    throw "XAMPP-Proxyvorlage fehlt: $proxyExample"
  }
  Copy-Item -LiteralPath $proxyExample -Destination (Join-Path $target "htaccess.fullmode.example")
  @(
    "MeshCore Hessen Analyzer R1 - XAMPP-Vorabpaket (NICHT PRODUKTIV ABGENOMMEN)",
    "Installationsordner: C:\\xampp\\htdocs\\$folder",
    "Browser: http://localhost/$([uri]::EscapeDataString($folder))/",
    "Der Analyzer funktioniert ohne Backend nur mit browserlokalen Funktionen.",
    "Optionaler Backend-/Adminbetrieb: Die Datei htaccess.fullmode.example nach Pruefung",
    "von mod_rewrite, mod_proxy, WebSocket-Upgrade und AllowOverride FileInfo",
    "ausschliesslich innerhalb DIESES Analyzerordners in .htaccess umbenennen.",
    "Die Proxyvorlage ist absichtlich nicht automatisch aktiv.",
    "Go-Backend separat ausserhalb von htdocs starten:",
    "analyzer -listen 127.0.0.1:8081 -origin http://localhost",
    "MariaDB-Zugang und SMTP ausschliesslich serverseitig konfigurieren.",
    "Keine produktive Installation vor vollstaendiger Abnahme.",
    "Details: deploy/xampp/README.md und docs/DOWNLOADS_R1.md im Repository"
  ) | Set-Content -LiteralPath (Join-Path $target "XAMPP-HINWEISE.txt") -Encoding UTF8
  Compress-Archive -LiteralPath $target -DestinationPath (Join-Path $workOut $zipName) -CompressionLevel Optimal -Force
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
  Compress-Archive -LiteralPath $dir -DestinationPath (Join-Path $workOut $zipName) -CompressionLevel Optimal -Force
}
Push-Location $root
try {
  $npm = if ($env:OS -eq "Windows_NT") { "npm.cmd" } else { "npm" }
  $version = & node -p "process.versions.node.split('.')[0]"
  if ($LASTEXITCODE -ne 0 -or [int]$version -ne 24) { throw "Node.js 24 ist erforderlich" }
  New-Item -ItemType Directory -Force -Path $out | Out-Null
  if (Test-Path $stage) { Remove-Item -LiteralPath $stage -Recurse -Force }
  New-Item -ItemType Directory -Force -Path $stage | Out-Null
  New-Item -ItemType Directory -Force -Path $workOut | Out-Null
  # A build from a Git checkout must match HEAD byte-for-byte for tracked
  # source files. Otherwise an arbitrary -SourceCommit could mislabel artifacts.
  $gitHead = ""
  if (Test-Path -LiteralPath (Join-Path $root ".git")) {
    $gitHead = (& git -C $root rev-parse --verify HEAD).Trim()
    if ($LASTEXITCODE -ne 0 -or $gitHead -notmatch "^[0-9a-f]{40}$") {
      throw "Git-HEAD konnte nicht verifiziert werden."
    }
    $changes = @(& git -C $root status --porcelain --untracked-files=normal)
    if ($LASTEXITCODE -ne 0) { throw "Git-Arbeitsverzeichnis konnte nicht geprueft werden." }
    if ($changes.Count -ne 0) {
      throw "Git-Arbeitsverzeichnis ist nicht sauber. Paketbau nur aus committed Quellen."
    }
    if (!$SourceCommit) { $SourceCommit = $gitHead }
  }
  # Source ZIPs do not contain .git: require the exact SHA in the extracted
  # directory name or an explicitly supplied 40-character source SHA.
  if (!$SourceCommit -and ((Split-Path $root -Leaf) -match "([0-9a-f]{40})$")) {
    $SourceCommit = $Matches[1]
  }
  if (!$SourceCommit -or $SourceCommit -notmatch "^[0-9a-f]{40}$") {
    throw "40-stellige Quellcommit-Angabe erforderlich (Parameter -SourceCommit)."
  }
  if ($gitHead -and $SourceCommit -ne $gitHead) {
    throw "SourceCommit stimmt nicht mit dem Git-HEAD ueberein."
  }
  Run $npm @("ci")
  # Local archive builds must not bypass the original unit and browser gates.
  # Playwright Chromium must already be installed; never silently skip E2E.
  Run $npm @("test")
  # Test the static production output, not Vite's cold on-demand transform.
  # This is also the exact root build later packed for KeyHelp.
  Run $npm @("run", "build")
  $nodePath = (Get-Command node).Source
  $env:PLAYWRIGHT_WEB_COMMAND = '"' + $nodePath + '" node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 5173 --strictPort'
  try {
    # The release gate is intentionally serial for small supported build hosts.
    Run $npm @("run", "test:e2e", "--", "--workers=1")
  }
  finally { Remove-Item Env:PLAYWRIGHT_WEB_COMMAND -ErrorAction SilentlyContinue }
  Run $npm @("audit", "--audit-level=high")
  Build-Xampp "meshcore-analyzer" "MeshCore-Analyzer-XAMPP-Standard.zip"
  Build-Xampp "MeshCore Hessen Analizer" "MeshCore-Analyzer-XAMPP-Bestehender-Ordner.zip"
  Remove-Item Env:ANALYZER_XAMPP_FOLDER -ErrorAction SilentlyContinue
  Run $npm @("run", "build")
  $dist = Join-Path $root "dist"
  if (!(Test-Path (Join-Path $dist "index.html")) -or !(Test-Path (Join-Path $dist "assets"))) {
    throw "KeyHelp-Build unvollstaendig"
  }
  Compress-Archive -Path (Join-Path $dist "*") -DestinationPath (Join-Path $workOut "MeshCore-Analyzer-KeyHelp-Frontend.zip") -CompressionLevel Optimal -Force
  if (!$FrontendOnly) {
    if (!(Get-Command go -ErrorAction SilentlyContinue)) { throw "Go fehlt; ggf. -FrontendOnly verwenden" }
    $goVersion = (& go version)
    if ($LASTEXITCODE -ne 0 -or $goVersion -notmatch "go1\.26\.10(?:\s|$)") {
      throw "Go 1.26.10 ist fuer reproduzierbare Backendpakete erforderlich (gefunden: $goVersion)"
    }
    if (!$env:DB_NAME -or $env:DB_NAME -notmatch "_test$") {
      throw "DB_NAME muss fuer den Release-Gate auf eine isolierte *_test-Datenbank zeigen."
    }
    if (!$env:DB_USER -or !$env:DB_PASSWORD) {
      throw "DB_USER und DB_PASSWORD muessen fuer den MariaDB-Release-Gate gesetzt sein."
    }
    if ($env:DB_HOST -and $env:DB_HOST -notin @("127.0.0.1", "localhost")) {
      throw "Der Paketbau akzeptiert fuer Tests ausschliesslich eine lokale MariaDB."
    }
    Push-Location (Join-Path $root "backend")
    try {
      Run "go" @("mod", "verify")
      Run "go" @("test", "-count=1", "./...")
      Run "go" @("vet", "./...")
      if (!(Get-Command gcc -ErrorAction SilentlyContinue)) {
        throw "GCC fehlt; der verpflichtende Go-Race-Detector darf nicht uebersprungen werden."
      }
      $env:CGO_ENABLED = "1"
      Run "go" @("test", "-race", "-count=1", "./...")
    }
    finally { Pop-Location }
    Build-Backend "linux" "MeshCore-Analyzer-Backend-Linux-amd64.zip" "analyzer"
    Build-Backend "windows" "MeshCore-Analyzer-Backend-Windows-amd64.zip" "analyzer.exe"
  }
  @(
    "MeshCore Hessen Analyzer R1 - TECHNISCHER RELEASEKANDIDAT",
    "Quellcommit: $SourceCommit",
    "XAMPP Standard: ZIP nach C:\xampp\htdocs entpacken, URL http://localhost/meshcore-analyzer/",
    "XAMPP bisheriger Ordner: ZIP nach C:\xampp\htdocs entpacken, URL http://localhost/MeshCore%20Hessen%20Analizer/",
    "KeyHelp: Frontend-ZIP-Inhalt nur in den Webroot einer eigenen Analyzer-Subdomain entpacken.",
    "Backend: niemals in htdocs/Webroot entpacken; benoetigt getrennte DB, sichere Konfiguration und Proxy.",
    "Ohne Go-Backend funktionieren nur browserlokale Funktionen.",
    "Anleitung: docs/DOWNLOADS_R1.md im GitHub-Repository",
    "Technischer Build geprueft; reale Hardware-, SMTP- und Zielsystemabnahme bleiben offen."
  ) | Set-Content -LiteralPath (Join-Path $workOut "BITTE-LESEN.txt") -Encoding UTF8
  $checks = @(Get-ChildItem -LiteralPath $workOut -Filter "*.zip" -File | Sort-Object Name | ForEach-Object {
    "$((Get-FileHash $_.FullName -Algorithm SHA256).Hash.ToLowerInvariant())  $($_.Name)"
  })
  [IO.File]::WriteAllLines((Join-Path $workOut "SHA256SUMS.txt"), [string[]]$checks, [Text.Encoding]::ASCII)
  # Reject partial/mixed archives. In -FrontendOnly mode old backend ZIPs
  # must not masquerade as binaries belonging to this new build.
  $allZips = @(
    "MeshCore-Analyzer-XAMPP-Standard.zip",
    "MeshCore-Analyzer-XAMPP-Bestehender-Ordner.zip",
    "MeshCore-Analyzer-KeyHelp-Frontend.zip",
    "MeshCore-Analyzer-Backend-Linux-amd64.zip",
    "MeshCore-Analyzer-Backend-Windows-amd64.zip"
  )
  $expected = @($allZips[0..2])
  if (!$FrontendOnly) { $expected += @($allZips[3..4]) }
  $built = @(Get-ChildItem -LiteralPath $workOut -File -Filter "*.zip" | ForEach-Object { $_.Name })
  if (@(Compare-Object -ReferenceObject $expected -DifferenceObject $built).Count -ne 0) {
    throw "Paketliste unvollstaendig oder enthaelt fremde Archive."
  }
  foreach ($required in @("BITTE-LESEN.txt", "SHA256SUMS.txt")) {
    if (!(Test-Path -LiteralPath (Join-Path $workOut $required))) {
      throw "Manifest fehlt: $required"
    }
  }
  # Do not touch previous published archives if an earlier build step failed.
  foreach ($name in ($allZips + @("BITTE-LESEN.txt", "SHA256SUMS.txt"))) {
    $previous = Join-Path $out $name
    if (Test-Path -LiteralPath $previous) { Remove-Item -LiteralPath $previous -Force }
  }
  Get-ChildItem -LiteralPath $workOut -File | ForEach-Object {
    Move-Item -LiteralPath $_.FullName -Destination (Join-Path $out $_.Name)
  }
  Get-ChildItem -LiteralPath $out -File | Select-Object Name, Length
}
finally {
  Remove-Item Env:ANALYZER_XAMPP_FOLDER -ErrorAction SilentlyContinue
  Remove-Item Env:GOOS -ErrorAction SilentlyContinue
  Remove-Item Env:GOARCH -ErrorAction SilentlyContinue
  Remove-Item Env:CGO_ENABLED -ErrorAction SilentlyContinue
  Remove-Item Env:PLAYWRIGHT_WEB_COMMAND -ErrorAction SilentlyContinue
  Pop-Location
}
