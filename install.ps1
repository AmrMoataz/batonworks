# Installs the command "baton" on Windows. In PowerShell:
#   irm https://raw.githubusercontent.com/AmrMoataz/batonworks/main/install.ps1 | iex
# It puts three small files in .baton in your home folder, and that folder in your PATH. It changes nothing else.
# To remove it: delete the folder .baton, and take .baton\bin out of your PATH.
& {
  $ErrorActionPreference = 'Stop'
  $ProgressPreference = 'SilentlyContinue' # the progress bar makes downloads slow
  [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
  $version = if ($env:BATON_VERSION) { $env:BATON_VERSION } else { 'main' }
  $from = "https://raw.githubusercontent.com/AmrMoataz/batonworks/$version"

  # What it needs to work. It only installs something after a yes.
  $needs = @(
    @{ Command = 'node'; Name = 'Node'; Id = 'OpenJS.NodeJS.LTS'; Page = 'https://nodejs.org' },
    @{ Command = 'git'; Name = 'Git'; Id = 'Git.Git'; Page = 'https://git-scm.com' },
    @{ Command = 'gh'; Name = "GitHub's own command"; Id = 'GitHub.cli'; Page = 'https://cli.github.com' }
  )
  $missing = { $needs | Where-Object { -not (Get-Command $_.Command -ErrorAction SilentlyContinue) } }
  $absent = @(& $missing)
  if ($absent) {
    Write-Host "Batonworks also needs: $(($absent | ForEach-Object { $_.Name }) -join ', ')"
    if ((Get-Command winget -ErrorAction SilentlyContinue) -and (Read-Host 'Install that now? (y/n)') -match '^y') {
      foreach ($n in $absent) { winget install --exact --id $n.Id }
      $env:Path = @([Environment]::GetEnvironmentVariable('Path', 'Machine'), [Environment]::GetEnvironmentVariable('Path', 'User'), $env:Path) -join ';'
      $absent = @(& $missing)
    }
    if ($absent) {
      Write-Host "`nGet this first, and then run the same line again in a new window:"
      foreach ($n in $absent) { Write-Host "  $($n.Name): $($n.Page)" }
      return
    }
  }
  $node = [int](((node --version) -replace '^v') -split '\.')[0]
  if ($node -lt 22) { Write-Host "Your Node is version $node, and Batonworks needs 22 or newer: https://nodejs.org"; return }

  $home_ = Join-Path $env:USERPROFILE '.baton'
  $app = Join-Path $home_ 'app'; $bin = Join-Path $home_ 'bin'
  New-Item -ItemType Directory -Force (Join-Path $app 'tools'), $bin | Out-Null
  foreach ($f in 'package.json', 'tools/baton.js', 'tools/version.js') { Invoke-WebRequest -UseBasicParsing "$from/$f" -OutFile (Join-Path $app $f) }
  Set-Content (Join-Path $bin 'baton.cmd') "@node ""%~dp0..\app\tools\baton.js"" %*" -Encoding ascii
  [IO.File]::WriteAllText((Join-Path $bin 'baton'), "#!/bin/sh`nexec node ""`$(dirname ""`$0"")/../app/tools/baton.js"" ""`$@""`n") # for Git Bash

  # The PATH is read and written as it is, so names like %USERPROFILE% in it stay.
  $key = [Microsoft.Win32.Registry]::CurrentUser.OpenSubKey('Environment', $true)
  $path = [string]$key.GetValue('Path', '', 'DoNotExpandEnvironmentNames')
  if (($path -split ';') -notcontains $bin) {
    $key.SetValue('Path', (@($path.TrimEnd(';'), $bin) | Where-Object { $_ }) -join ';', 'ExpandString')
    [Environment]::SetEnvironmentVariable('BATON_PATH', $null, 'User') # this tells open windows that something changed
  }
  $key.Close()
  if (($env:Path -split ';') -notcontains $bin) { $env:Path += ";$bin" }

  Write-Host "`nbaton is installed. It works in this window and in every new one.`n"
  Write-Host "  baton start    start a new project`n  baton open     open the dashboard, in the folder of a project`n  baton          everything it can do`n"
}
