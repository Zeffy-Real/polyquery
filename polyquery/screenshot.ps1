$chrome = "$env:LOCALAPPDATA\Google\Chrome\Application\chrome.exe"
$outDir = "D:\ClaudeProjects\mid-level-claude-projects\polyquery\screenshots"
$base = "http://localhost:3000"

if (-not (Test-Path $chrome)) {
    Write-Host "Chrome not found at: $chrome"
    exit 1
}

# Clean old files
Remove-Item "$outDir\*.png" -Force -ErrorAction SilentlyContinue
Remove-Item "$outDir\*.html" -Force -ErrorAction SilentlyContinue

$pages = @(
    @{url="$base/developer";            file="01-developer-home.png"},
    @{url="$base/developer/docs";       file="02-developer-docs.png"},
    @{url="$base/developer/playground"; file="03-developer-playground.png"},
    @{url="$base/developer/keys";       file="04-developer-keys.png"},
    @{url="$base/developer/stats";      file="05-developer-stats.png"},
    @{url="$base/admin/login";          file="06-admin-login.png"},
    @{url="$base/admin/dashboard";      file="07-admin-dashboard.png"},
    @{url="$base/admin/workspaces";     file="08-admin-workspaces.png"}
)

foreach ($page in $pages) {
    $outPath = Join-Path $outDir $page.file
    Write-Host "Capturing: $($page.url) -> $($page.file)"
    & $chrome `
        --headless `
        --disable-gpu `
        --no-sandbox `
        --window-size=1440,900 `
        --screenshot="$outPath" `
        --virtual-time-budget=3000 `
        --hide-scrollbars `
        "$($page.url)" 2>$null

    if (Test-Path $outPath) {
        $size = (Get-Item $outPath).Length
        Write-Host "  OK: $size bytes"
    } else {
        Write-Host "  FAIL: screenshot not saved"
    }
}

Write-Host ""
Write-Host "Screenshots saved to: $outDir"
Get-ChildItem $outDir -Filter "*.png" | ForEach-Object { Write-Host "  $($_.Name) ($([math]::Round($_.Length/1KB,1)) KB)" }
