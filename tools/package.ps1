$ErrorActionPreference = "Stop"

$root = Split-Path -Parent $PSScriptRoot
$manifestPath = Join-Path $root "manifest.json"
$manifest = Get-Content -LiteralPath $manifestPath -Raw | ConvertFrom-Json
$dist = Join-Path $root "dist"
$zip = Join-Path $dist "photoplus-a11y-patch-$($manifest.version).zip"

node --check (Join-Path $root "content.js") | Out-Null
Get-Content -LiteralPath $manifestPath -Raw | ConvertFrom-Json | Out-Null

New-Item -ItemType Directory -Force -Path $dist | Out-Null
if (Test-Path -LiteralPath $zip) {
  Remove-Item -LiteralPath $zip
}

$items = @(
  "manifest.json",
  "content.js",
  "styles.css",
  "icons"
)

$paths = $items | ForEach-Object { Join-Path $root $_ }
Compress-Archive -Path $paths -DestinationPath $zip
Write-Host $zip
