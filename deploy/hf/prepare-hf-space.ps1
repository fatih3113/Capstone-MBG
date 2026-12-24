param(
    [Parameter(Mandatory = $true)]
    [string]$TargetDir
)

$ErrorActionPreference = "Stop"
$RepoRoot = Resolve-Path (Join-Path $PSScriptRoot "..\..")

if (-not (Test-Path $TargetDir)) {
    New-Item -ItemType Directory -Path $TargetDir | Out-Null
}

Write-Host "Menyalin source project ke $TargetDir (tanpa .git, node_modules, venv, .env)..."
$null = robocopy $RepoRoot $TargetDir /E /XD .git node_modules venv dist coverage __pycache__ frontend backup /XF .env *.pyc *.tar.gz backup.sql /NFL /NDL /NJH /NJS /nc /ns /np
if ($LASTEXITCODE -ge 8) {
    throw "robocopy gagal dengan kode $LASTEXITCODE"
}

Copy-Item (Join-Path $PSScriptRoot "Dockerfile") (Join-Path $TargetDir "Dockerfile") -Force
Copy-Item (Join-Path $PSScriptRoot "SPACE_README.md") (Join-Path $TargetDir "README.md") -Force

@"
*.pkl filter=lfs diff=lfs merge=lfs -text
*.pt filter=lfs diff=lfs merge=lfs -text
"@ | Set-Content -Path (Join-Path $TargetDir ".gitattributes") -Encoding UTF8

Write-Host "Selesai! Folder $TargetDir siap untuk di-commit dan git push ke Hugging Face Spaces."
