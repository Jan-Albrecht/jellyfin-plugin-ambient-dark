<#
.SYNOPSIS
    Tests, builds and packages the Ambient Dark plugin.

.DESCRIPTION
    1. Runs the C# tests and the JS tests (skip with -SkipTests).
    2. Builds Jellyfin.Plugin.AmbientDark.dll in Release.
    3. Writes meta.json: name, owner, description and so on come from plugin-info.json, targetAbi from
       JellyfinVersion in Directory.Build.props.
    4. Zips dll + meta.json + the plugin image + the font licenses to artifacts\ambient-dark_<version>.zip and
       prints its MD5. The plugin image (assets\ambient-dark-plugin-image.svg, 16:9) is the picture on
       Dashboard -> Plugins. The fonts are embedded in the dll; their SIL OFL texts ship next to it.
    5. With -Release: adds the version to manifest.json, the plugin repository Jellyfin reads
       (tools\update-manifest.mjs). CHANGELOG.md needs a "## <version>" section, which becomes the
       changelog on the plugin page. The GitHub release workflow runs this step; the zip it uploads must
       be the one the MD5 was taken from.

.EXAMPLE
    .\build.ps1 -Version 1.0.0.0

.EXAMPLE
    .\build.ps1 -Version 1.0.0.0 -Release
#>
param(
    [ValidatePattern('^\d+\.\d+\.\d+\.\d+$')]
    [string]$Version = '1.0.0.0',
    [switch]$SkipTests,
    [switch]$Release
)

$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest

$root = $PSScriptRoot
$solution = Join-Path $root 'Jellyfin.Plugin.AmbientDark.slnx'
$project = Join-Path $root 'src\Jellyfin.Plugin.AmbientDark\Jellyfin.Plugin.AmbientDark.csproj'
$dllName = 'Jellyfin.Plugin.AmbientDark.dll'
$pluginInfo = Get-Content (Join-Path $root 'plugin-info.json') -Raw -Encoding UTF8 | ConvertFrom-Json
$metaFields = 'category', 'guid', 'name', 'description', 'owner', 'overview', 'imagePath'
$pluginImageSource = Join-Path $root "assets\$($pluginInfo.imagePath)"
$fontLicenses = Join-Path $root 'src\Jellyfin.Plugin.AmbientDark\Resources\fonts\OFL-*.txt'
$changelog = Join-Path $root 'CHANGELOG.md'
$updateManifest = Join-Path $root 'tools\update-manifest.mjs'
$artifacts = Join-Path $root 'artifacts'
$staging = Join-Path $artifacts "ambient-dark_$Version"
$zipPath = Join-Path $artifacts "ambient-dark_$Version.zip"

function Invoke-Checked {
    param([scriptblock]$Command, [string]$Step)
    & $Command
    if ($LASTEXITCODE -ne 0) {
        throw "$Step failed (exit code $LASTEXITCODE)"
    }
}

function Get-TargetAbi {
    [xml]$props = Get-Content (Join-Path $root 'Directory.Build.props')
    $jellyfinVersion = $props.Project.PropertyGroup.JellyfinVersion | Where-Object { $_ } | Select-Object -First 1
    return "$jellyfinVersion.0"
}

# Without its changelog section a release would only fail at the end, after the tests and the build.
function Assert-ChangelogSection {
    $heading = "^## $([regex]::Escape($Version))\s*$"
    if (-not (Select-String -Path $changelog -Pattern $heading -Quiet)) {
        throw "CHANGELOG.md has no ""## $Version"" section."
    }
}

function Invoke-Tests {
    Invoke-Checked { dotnet test --solution $solution } 'C# tests'
    Push-Location (Join-Path $root 'tests\js')
    try {
        Invoke-Checked { npm ci --no-audit --no-fund } 'npm ci'
        Invoke-Checked { npm test } 'JS tests'
    }
    finally {
        Pop-Location
    }
}

function Write-Meta {
    param([string]$Folder)
    $meta = [ordered]@{}
    foreach ($field in $metaFields) {
        $meta[$field] = $pluginInfo.$field
    }
    $meta.targetAbi = Get-TargetAbi
    $meta.timestamp = (Get-Date).ToUniversalTime().ToString('yyyy-MM-ddTHH:mm:ssZ')
    $meta.version = $Version
    $utf8NoBom = New-Object System.Text.UTF8Encoding $false
    [System.IO.File]::WriteAllText((Join-Path $Folder 'meta.json'), ($meta | ConvertTo-Json), $utf8NoBom)
}

if ($Release) {
    Assert-ChangelogSection
}

if (-not $SkipTests) {
    Invoke-Tests
}

Invoke-Checked { dotnet build $project -c Release "-p:Version=$Version" } 'Release build'

if (Test-Path $staging) {
    Remove-Item $staging -Recurse -Force
}
New-Item -ItemType Directory -Force $staging | Out-Null
Copy-Item (Join-Path $root "src\Jellyfin.Plugin.AmbientDark\bin\Release\net10.0\$dllName") $staging
Copy-Item $pluginImageSource $staging
Copy-Item $fontLicenses $staging
Write-Meta -Folder $staging
Compress-Archive -Path (Join-Path $staging '*') -DestinationPath $zipPath -Force

$md5 = (Get-FileHash $zipPath -Algorithm MD5).Hash.ToLowerInvariant()
Write-Host "Package:   $zipPath"
Write-Host "MD5:       $md5"
Write-Host "targetAbi: $(Get-TargetAbi)"

if ($Release) {
    Invoke-Checked { node $updateManifest --version $Version --zip $zipPath --target-abi (Get-TargetAbi) } 'manifest.json update'
}
