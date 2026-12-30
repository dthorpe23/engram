# One-time deploy of Engram to GitHub Pages (public repo dthorpe23/engram).
# Prerequisite: gh must be signed in with permission to create repos:
#   gh auth login --web        (choose GitHub.com, HTTPS, log in in the browser)
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)
git config http.postBuffer 524288000
$exists = $false
try { gh repo view dthorpe23/engram *> $null; $exists = ($LASTEXITCODE -eq 0) } catch { }
if (-not $exists) {
  gh repo create dthorpe23/engram --public --description "Engram: a phone-first memory gym" --source . --remote origin --push
} else {
  if (-not (git remote | Select-String -Quiet origin)) { git remote add origin https://github.com/dthorpe23/engram.git }
  git push -u origin main
}
try { gh api -X POST repos/dthorpe23/engram/pages -f "source[branch]=main" -f "source[path]=/" | Out-Null } catch { Write-Host "Pages may already be on." }
Write-Host ""
Write-Host "Deployed. In a minute or two Engram will be live at: https://dthorpe23.github.io/engram/"
