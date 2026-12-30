# One-time deploy of Engram to GitHub Pages.
# Prerequisite: gh signed in with permission to create repos:
#   gh auth login --web        (choose GitHub.com, HTTPS, log in in the browser)
# Usage: powershell -ExecutionPolicy Bypass -File tools\deploy.ps1 [-Repo owner/name]
param([string]$Repo = 'dthorpe23/engram')
$ErrorActionPreference = 'Stop'
function Check($what) { if ($LASTEXITCODE -ne 0) { throw "$what failed (exit $LASTEXITCODE). Nothing reported as deployed." } }
Set-Location (Split-Path $PSScriptRoot -Parent)
$owner, $name = $Repo.Split('/')
$me = gh api user --jq .login; Check 'gh sign-in check'
if ($me -ne $owner) { throw "gh is signed in as '$me', not '$owner'. Stopping." }
$expected = "https://github.com/$Repo.git"
git config http.postBuffer 524288000
Write-Host "About to publish branch main (commits below) PUBLICLY to $expected"
git log --format='  %h %an <%ae>  %s' main
if ((Read-Host "Type PUBLISH to continue") -ne 'PUBLISH') { throw 'Cancelled.' }
$view = gh repo view $Repo --json visibility 2>&1
if ($LASTEXITCODE -ne 0) {
  if ("$view" -notmatch 'Could not resolve|not found') { throw "Could not check repo: $view" }
  gh repo create $Repo --public --description "Engram: a phone-first memory gym"; Check 'repo create'
}
$origin = git remote get-url origin 2>$null
if (-not $origin) { git remote add origin $expected; Check 'remote add' }
elseif ($origin -ne $expected) { throw "origin points at '$origin', expected '$expected'. Stopping." }
git push -u origin main; Check 'push'
gh api "repos/$Repo/pages" --silent 2>$null
if ($LASTEXITCODE -ne 0) { gh api -X POST "repos/$Repo/pages" -f "source[branch]=main" -f "source[path]=/" --silent; Check 'enable Pages' }
Write-Host ""
Write-Host "Pushed and Pages is on. In a minute or two: https://$owner.github.io/$name/"
