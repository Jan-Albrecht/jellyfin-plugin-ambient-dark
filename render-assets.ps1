<#
.SYNOPSIS
    Updates the plugin picture and renders the starter avatar PNGs from their SVG sources.

.DESCRIPTION
    - src\Jellyfin.Plugin.AmbientDark\Resources\img\ambient-dark-icon.svg -> into assets\ambient-dark-plugin-image.svg
      (the picture on Dashboard -> Plugins). The icon is drawn in greys, so the picture is grey.
    - assets\avatars\src\<group>-<Name>.svg -> assets\avatars\<group>-<Name>.png (starter avatar set;
      the file name sets the gallery group and caption, e.g. basic-Robot -> group "Basic", "Robot")

    Uses Microsoft Edge in headless mode, so no extra tools are needed. Run it again whenever one of
    the SVGs changes. Edge gets a throwaway profile in assets\.edge-profile, so a running Edge is not
    touched; the script deletes that folder again when it is done.

.PARAMETER PluginImageOnly
    Only update the plugin picture (no Edge needed).

.EXAMPLE
    .\render-assets.ps1
.EXAMPLE
    .\render-assets.ps1 -PluginImageOnly
#>
param([switch]$PluginImageOnly)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

# Matches the width/height attributes of every source SVG; screenshots are taken at 1:1.
$imageSize = 512
$transparentBackground = '00000000'
# AvatarStore.MaxFileBytes: larger files are refused by the gallery upload.
$maxAvatarBytes = 1MB

# The logo inside the plugin picture: the line between the picture's <g transform="..."> and </g>.
$pastedLogo = '(?s)(?<head><g transform="[^"]*">\r?\n).*?(?<tail>\r?\n</g>)'

$root = $PSScriptRoot
$assets = Join-Path $root 'assets'
$iconSource = Join-Path $root 'src\Jellyfin.Plugin.AmbientDark\Resources\img\ambient-dark-icon.svg'
$pluginImage = Join-Path $assets 'ambient-dark-plugin-image.svg'
$avatarSources = Join-Path $assets 'avatars\src'
$avatarOutput = Join-Path $assets 'avatars'
$profileFolder = Join-Path $assets '.edge-profile'
$edgeCandidates = @(
    (Join-Path ${env:ProgramFiles(x86)} 'Microsoft\Edge\Application\msedge.exe'),
    (Join-Path $env:ProgramFiles 'Microsoft\Edge\Application\msedge.exe')
)

function Update-PluginImage {
    $icon = [IO.File]::ReadAllText($iconSource)
    $image = [IO.File]::ReadAllText($pluginImage)
    if (-not [regex]::IsMatch($image, $pastedLogo)) {
        throw "No <g transform=...> with the logo found in $pluginImage"
    }
    $updated = [regex]::Replace($image, $pastedLogo, [Text.RegularExpressions.MatchEvaluator] {
            param($match)
            $match.Groups['head'].Value + $icon + $match.Groups['tail'].Value
        })
    [IO.File]::WriteAllText($pluginImage, $updated)
    Write-Host 'ambient-dark-plugin-image.svg   logo pasted'
}

function Find-Edge {
    $edge = $edgeCandidates | Where-Object { Test-Path $_ } | Select-Object -First 1
    if (-not $edge) {
        throw "Microsoft Edge not found. Looked in: $($edgeCandidates -join ', ')"
    }
    return $edge
}

function Get-RenderJobs {
    foreach ($svg in Get-ChildItem $avatarSources -Filter '*.svg' | Sort-Object Name) {
        [pscustomobject]@{ Source = $svg.FullName; Target = Join-Path $avatarOutput ($svg.BaseName + '.png') }
    }
}

function Invoke-EdgeScreenshot {
    param([string]$Edge, [string]$Source, [string]$Target)
    if (Test-Path $Target) {
        Remove-Item $Target
    }
    $arguments = @(
        '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run',
        "--user-data-dir=`"$profileFolder`"",
        "--default-background-color=$transparentBackground",
        "--window-size=$imageSize,$imageSize",
        "--screenshot=`"$Target`"",
        ([System.Uri]$Source).AbsoluteUri
    )
    $process = Start-Process -FilePath $Edge -ArgumentList $arguments -Wait -PassThru -NoNewWindow
    if ($process.ExitCode -ne 0) {
        throw "Edge exited with code $($process.ExitCode) for $Source"
    }
    if (-not (Test-Path $Target)) {
        throw "Edge finished but wrote no file for $Source"
    }
}

Update-PluginImage
if ($PluginImageOnly) {
    return
}

$edge = Find-Edge
New-Item -ItemType Directory -Force $avatarOutput | Out-Null
try {
    foreach ($job in Get-RenderJobs) {
        Invoke-EdgeScreenshot -Edge $edge -Source $job.Source -Target $job.Target
        $size = (Get-Item $job.Target).Length
        Write-Host ('{0,-26} {1,8} bytes' -f (Split-Path $job.Target -Leaf), $size)
        if ($size -gt $maxAvatarBytes) {
            Write-Warning "$($job.Target) is larger than the 1 MB gallery upload limit"
        }
    }
}
finally {
    if (Test-Path $profileFolder) {
        Remove-Item $profileFolder -Recurse -Force
    }
}
