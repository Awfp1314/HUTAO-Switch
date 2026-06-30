$ErrorActionPreference = 'Stop'

$scriptUnderTest = Join-Path $PSScriptRoot 'check-fork-clean.ps1'
if (-not (Test-Path $scriptUnderTest)) {
  throw "Missing script under test: $scriptUnderTest"
}

function New-TestRepo {
  $repo = Join-Path ([System.IO.Path]::GetTempPath()) ("hutao-fork-clean-" + [System.Guid]::NewGuid().ToString('N'))
  New-Item -ItemType Directory -Path $repo | Out-Null
  git -C $repo init | Out-Null
  git -C $repo config user.email 'test@example.invalid'
  git -C $repo config user.name 'Fork Clean Test'
  Set-Content -Path (Join-Path $repo 'README.md') -Value '# HUTAO Switch' -Encoding UTF8
  git -C $repo add README.md
  git -C $repo commit -m 'test: baseline' | Out-Null
  return $repo
}

function Invoke-Check {
  param(
    [Parameter(Mandatory = $true)]
    [string] $Repo
  )

  $output = & powershell -NoProfile -ExecutionPolicy Bypass -File $scriptUnderTest -Root $Repo 2>&1
  return [pscustomobject]@{
    ExitCode = $LASTEXITCODE
    Output = ($output | Out-String)
  }
}

function Assert-Equal {
  param(
    [Parameter(Mandatory = $true)]
    [object] $Actual,
    [Parameter(Mandatory = $true)]
    [object] $Expected,
    [Parameter(Mandatory = $true)]
    [string] $Message
  )

  if ($Actual -ne $Expected) {
    throw "$Message Expected '$Expected', got '$Actual'."
  }
}

function Assert-Match {
  param(
    [Parameter(Mandatory = $true)]
    [string] $Text,
    [Parameter(Mandatory = $true)]
    [string] $Pattern,
    [Parameter(Mandatory = $true)]
    [string] $Message
  )

  if ($Text -notmatch $Pattern) {
    throw "$Message Pattern '$Pattern' was not found in:`n$Text"
  }
}

$repos = @()
try {
  $repo = New-TestRepo
  $repos += $repo
  Add-Content -Path (Join-Path $repo 'README.md') -Value 'Technical update for HUTAO Switch.'
  $result = Invoke-Check -Repo $repo
  Assert-Equal -Actual $result.ExitCode -Expected 0 -Message 'Clean HUTAO-only changes should pass.'

  $repo = New-TestRepo
  $repos += $repo
  Add-Content -Path (Join-Path $repo 'README.md') -Value 'Official site: https://ccswitch.io'
  $result = Invoke-Check -Repo $repo
  Assert-Equal -Actual $result.ExitCode -Expected 1 -Message 'New upstream official domain should fail.'
  Assert-Match -Text $result.Output -Pattern 'ccswitch\.io' -Message 'Failure should report the blocked domain.'

  $repo = New-TestRepo
  $repos += $repo
  Set-Content -Path (Join-Path $repo 'README.md') -Value @('# HUTAO Switch', 'Historical note: CC Switch') -Encoding UTF8
  git -C $repo add README.md
  git -C $repo commit -m 'test: historical upstream wording' | Out-Null
  Add-Content -Path (Join-Path $repo 'README.md') -Value 'Local HUTAO-only line.'
  $result = Invoke-Check -Repo $repo
  Assert-Equal -Actual $result.ExitCode -Expected 0 -Message 'Unchanged historical blocked words should not fail default diff mode.'

  $repo = New-TestRepo
  $repos += $repo
  New-Item -ItemType Directory -Path (Join-Path $repo 'docs') | Out-Null
  Set-Content -Path (Join-Path $repo 'docs/FORK_DELTA.md') -Value @(
    '# Fork Delta',
    'Do not reintroduce CC Switch or ccswitch.io into product files.'
  ) -Encoding UTF8
  $result = Invoke-Check -Repo $repo
  Assert-Equal -Actual $result.ExitCode -Expected 0 -Message 'Governance docs may name blocked strings as rules.'

  $repo = New-TestRepo
  $repos += $repo
  New-Item -ItemType Directory -Path (Join-Path $repo 'docs') | Out-Null
  Set-Content -Path (Join-Path $repo 'docs/FORK_DELTA.md') -Value @(
    '# Fork Delta',
    '## Removed Functionality Guard',
    '- fork-clean-forbid: Legacy Cloud Sync Panel'
  ) -Encoding UTF8
  Set-Content -Path (Join-Path $repo 'src.ts') -Value 'export const title = "Legacy Cloud Sync Panel";' -Encoding UTF8
  $result = Invoke-Check -Repo $repo
  Assert-Equal -Actual $result.ExitCode -Expected 1 -Message 'Reintroduced removed functionality markers should fail.'
  Assert-Match -Text $result.Output -Pattern 'Legacy Cloud Sync Panel' -Message 'Failure should report the removed functionality marker.'
  Assert-Match -Text $result.Output -Pattern 'removed HUTAO functionality' -Message 'Failure should identify the removed-functionality rule.'

  Write-Host 'check-fork-clean tests passed'
} finally {
  foreach ($repo in $repos) {
    if (Test-Path $repo) {
      Remove-Item -LiteralPath $repo -Recurse -Force
    }
  }
}
