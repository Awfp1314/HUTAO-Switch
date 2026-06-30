[CmdletBinding()]
param(
  [string] $Root = '',
  [string] $Against = 'HEAD',
  [switch] $All
)

$ErrorActionPreference = 'Stop'

if ([string]::IsNullOrWhiteSpace($Root)) {
  $Root = Join-Path $PSScriptRoot '..'
}

$rootPath = (Resolve-Path $Root).Path

function Convert-ToRepoPath {
  param([Parameter(Mandatory = $true)][string] $Path)
  return ($Path -replace '\\', '/').TrimStart('./')
}

$exemptPathPatterns = @(
  '(^|/)AGENTS\.md$',
  '(^|/)PROMPT_REMOVE_OFFICIAL\.md$',
  '(^|/)docs/FORK_DELTA\.md$',
  '(^|/)scripts/check-fork-clean\.ps1$',
  '(^|/)scripts/check-fork-clean\.tests\.ps1$'
)

$rules = @(
  [pscustomobject]@{ Name = 'upstream product name'; Pattern = '\bCC Switch\b' },
  [pscustomobject]@{ Name = 'upstream official domain'; Pattern = 'ccswitch\.io' },
  [pscustomobject]@{ Name = 'upstream repository link'; Pattern = 'farion1231/cc-switch' },
  [pscustomobject]@{ Name = 'tracking query parameter'; Pattern = 'utm_(campaign|content|medium|source|term)' },
  [pscustomobject]@{ Name = 'affiliate query parameter'; Pattern = '(\?|&|["''])(aff|ref)=' },
  [pscustomobject]@{ Name = 'sponsor copy'; Pattern = 'sponsor' },
  [pscustomobject]@{ Name = 'partner promotion field'; Pattern = 'partnerPromotionKey' },
  [pscustomobject]@{ Name = 'partner badge flag'; Pattern = 'isPartner\s*:\s*true' }
)

function Get-RemovedFunctionalityRules {
  $deltaPath = Join-Path $rootPath 'docs/FORK_DELTA.md'
  if (-not (Test-Path -LiteralPath $deltaPath -PathType Leaf)) {
    return @()
  }

  $dynamicRules = @()
  foreach ($line in Get-Content -LiteralPath $deltaPath) {
    if ($line -match '^\s*-\s*fork-clean-forbid:\s*(.+?)\s*$') {
      $marker = $Matches[1].Trim()
      if ([string]::IsNullOrWhiteSpace($marker)) {
        continue
      }
      $dynamicRules += [pscustomobject]@{
        Name = "removed HUTAO functionality: $marker"
        Pattern = [regex]::Escape($marker)
      }
    }
  }
  return $dynamicRules
}

$rules += @(Get-RemovedFunctionalityRules)

$issues = New-Object System.Collections.Generic.List[object]

function Test-IsExemptPath {
  param([Parameter(Mandatory = $true)][string] $RepoPath)

  $normalized = Convert-ToRepoPath $RepoPath
  foreach ($pattern in $exemptPathPatterns) {
    if ($normalized -match $pattern) {
      return $true
    }
  }
  return $false
}

function Add-LineIssue {
  param(
    [Parameter(Mandatory = $true)][string] $RepoPath,
    [int] $LineNumber,
    [Parameter(Mandatory = $true)][string] $Rule,
    [Parameter(Mandatory = $true)][string] $Text
  )

  $location = if ($LineNumber -gt 0) { "$RepoPath`:$LineNumber" } else { $RepoPath }
  $issues.Add([pscustomobject]@{
    Location = $location
    Rule = $Rule
    Text = $Text.Trim()
  })
}

function Test-Line {
  param(
    [Parameter(Mandatory = $true)][string] $RepoPath,
    [int] $LineNumber,
    [AllowEmptyString()][string] $Text
  )

  if (Test-IsExemptPath $RepoPath) {
    return
  }

  foreach ($rule in $rules) {
    if ($Text -match $rule.Pattern) {
      Add-LineIssue -RepoPath $RepoPath -LineNumber $LineNumber -Rule $rule.Name -Text $Text
    }
  }
}

function Invoke-Git {
  param([Parameter(Mandatory = $true)][string[]] $Arguments)

  $output = & git -C $rootPath @Arguments 2>&1
  if ($LASTEXITCODE -ne 0) {
    throw "git $($Arguments -join ' ') failed:`n$($output | Out-String)"
  }
  return $output
}

function Scan-Diff {
  $diff = Invoke-Git -Arguments @('diff', '--unified=0', '--no-ext-diff', $Against, '--', '.')
  $currentPath = $null
  $newLineNumber = 0

  foreach ($rawLine in $diff) {
    $line = [string] $rawLine

    if ($line -match '^diff --git a/(.*?) b/(.*)$') {
      $currentPath = Convert-ToRepoPath $Matches[2]
      $newLineNumber = 0
      continue
    }

    if ($line -match '^\+\+\+ b/(.*)$') {
      $currentPath = Convert-ToRepoPath $Matches[1]
      continue
    }

    if ($line -match '^@@ -\d+(?:,\d+)? \+(\d+)(?:,\d+)? @@') {
      $newLineNumber = [int] $Matches[1]
      continue
    }

    if ($null -eq $currentPath) {
      continue
    }

    if ($line.StartsWith('+++')) {
      continue
    }

    if ($line.StartsWith('+')) {
      Test-Line -RepoPath $currentPath -LineNumber $newLineNumber -Text $line.Substring(1)
      $newLineNumber += 1
      continue
    }

    if ($line.StartsWith('-') -or $line.StartsWith('\')) {
      continue
    }

    if ($newLineNumber -gt 0) {
      $newLineNumber += 1
    }
  }
}

function Scan-File {
  param([Parameter(Mandatory = $true)][string] $RepoPath)

  if (Test-IsExemptPath $RepoPath) {
    return
  }

  $fullPath = Join-Path $rootPath $RepoPath
  if (-not (Test-Path -LiteralPath $fullPath -PathType Leaf)) {
    return
  }

  try {
    $lineNumber = 0
    foreach ($line in Get-Content -LiteralPath $fullPath) {
      $lineNumber += 1
      Test-Line -RepoPath (Convert-ToRepoPath $RepoPath) -LineNumber $lineNumber -Text $line
    }
  } catch {
    Write-Warning "Skipped unreadable file: $RepoPath"
  }
}

if ($All) {
  $tracked = Invoke-Git -Arguments @('ls-files')
  foreach ($path in $tracked) {
    Scan-File -RepoPath (Convert-ToRepoPath ([string] $path))
  }
} else {
  Scan-Diff
}

$untracked = Invoke-Git -Arguments @('ls-files', '--others', '--exclude-standard')
foreach ($path in $untracked) {
  Scan-File -RepoPath (Convert-ToRepoPath ([string] $path))
}

if ($issues.Count -eq 0) {
  Write-Host "Fork clean check passed. No new upstream branding or promotion strings found."
  exit 0
}

Write-Host "Fork clean check failed. Review or remove these upstream branding/promotion strings:"
foreach ($issue in $issues | Select-Object -First 100) {
  Write-Host "- $($issue.Location) [$($issue.Rule)] $($issue.Text)"
}

if ($issues.Count -gt 100) {
  Write-Host "... $($issues.Count - 100) more issue(s) omitted."
}

exit 1
