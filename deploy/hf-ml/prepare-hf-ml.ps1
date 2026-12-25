param(
    [Parameter(Mandatory = $true)]
    [string]$TargetDir
)

$ErrorActionPreference = "Stop"
$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot "..\..")
$MlSource = Join-Path $RepoRoot "ml-service"

if (-not (Test-Path $TargetDir)) {
    New-Item -ItemType Directory -Path $TargetDir | Out-Null
}

Write-Host "Menyalin ml-service ke $TargetDir (tanpa venv, __pycache__, .env)..."
$null = robocopy $MlSource $TargetDir /E /XD venv __pycache__ .git /XF .env *.pyc /NFL /NDL /NJH /NJS /nc /ns /np
if ($LASTEXITCODE -ge 8) {
    throw "robocopy gagal dengan kode $LASTEXITCODE"
}

if (Test-Path (Join-Path $TargetDir "app.py")) {
    Remove-Item (Join-Path $TargetDir "app.py") -Force
}
if (Test-Path (Join-Path $TargetDir "Dockerfile")) {
    Remove-Item (Join-Path $TargetDir "Dockerfile") -Force
}
Copy-Item (Join-Path $PSScriptRoot "webui.py") (Join-Path $TargetDir "webui.py") -Force
Copy-Item (Join-Path $PSScriptRoot "SPACE_README.md") (Join-Path $TargetDir "README.md") -Force
Copy-Item (Join-Path $PSScriptRoot "packages.txt") (Join-Path $TargetDir "packages.txt") -Force

# Pastikan gradio terpasang di requirements.txt HF Space
$reqPath = Join-Path $TargetDir "requirements.txt"
$reqContent = Get-Content $reqPath -Raw
if ($reqContent -notmatch "(?m)^gradio") {
    Add-Content -Path $reqPath -Value "`ngradio>=4.0.0"
}

@"
*.pkl filter=lfs diff=lfs merge=lfs -text
*.pt filter=lfs diff=lfs merge=lfs -text
"@ | Set-Content -Path (Join-Path $TargetDir ".gitattributes") -Encoding ASCII

Write-Host "Selesai! Folder $TargetDir siap untuk di-commit dan git push ke Hugging Face Space."
