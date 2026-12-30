# Owner-controlled offline release signing. Do not send passwords or the key to chat.
[CmdletBinding()]
param(
    [Parameter(Mandatory=$true)][string]$UnsignedApk,
    [Parameter(Mandatory=$true)][string]$Keystore,
    [Parameter(Mandatory=$true)][string]$Alias,
    [Parameter(Mandatory=$true)][string]$ExpectedCertificateSha256,
    [Parameter(Mandatory=$true)][string]$ExpectedApkSha256,
    [Parameter(Mandatory=$true)][string]$OutputDir,
    [string]$BuildTools = (Join-Path $env:LOCALAPPDATA 'Android\Sdk\build-tools\36.0.0')
)
$ErrorActionPreference = 'Stop'
$Expected = ($ExpectedCertificateSha256 -replace ':','').ToLowerInvariant()
if ($Expected -notmatch '^[0-9a-f]{64}$') { throw 'Expected SHA-256 certificate fingerprint required.' }
$apk = (Resolve-Path -LiteralPath $UnsignedApk).Path
$expectedApkHash = $ExpectedApkSha256.ToLowerInvariant()
if ($expectedApkHash -notmatch '^[0-9a-f]{64}
$repo = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
if ($key.StartsWith($repo + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) {
    throw 'Keep the release keystore outside the Git repository.'
}
$apksigner = Join-Path $BuildTools 'apksigner.bat'
$aapt = Join-Path $BuildTools 'aapt.exe'
$zipalign = Join-Path $BuildTools 'zipalign.exe'
foreach ($tool in @($apksigner,$aapt,$zipalign)) { if (!(Test-Path -LiteralPath $tool -PathType Leaf)) { throw "Missing $tool" } }
$badging = & $aapt dump badging $apk
if ($LASTEXITCODE -ne 0 -or ($badging -join "`n") -notmatch "package: name='com\.jconnectglobal\.germany'") {
    throw 'Expected production APK identity, not a QA or unrelated package.'
}
if (Test-Path -LiteralPath $OutputDir) { throw 'Use a new empty output directory; no overwrite.' }
$out = [IO.Path]::GetFullPath($OutputDir)
if ($out.StartsWith($repo + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) {
    throw 'Keep signed release output outside the Git repository.'
}
New-Item -ItemType Directory -Path $out | Out-Null
$aligned = Join-Path $out 'aligned-unsigned.apk'
$signed = Join-Path $out 'j-connect-germany.apk'
try {
    & $zipalign -p -f 4 $apk $aligned
    if ($LASTEXITCODE -ne 0) { throw 'zipalign failed' }
    # apksigner prompts for passwords; never pass them in arguments or write them to a file.
    & $apksigner sign --ks $key --ks-key-alias $Alias --out $signed $aligned
    if ($LASTEXITCODE -ne 0) { throw 'Signing failed' }
    $report = & $apksigner verify --verbose --print-certs $signed
    if ($LASTEXITCODE -ne 0) { throw 'APK verification failed' }
    $digestLines = @($report | Select-String '^Signer #\d+ certificate SHA-256 digest: ([0-9a-fA-F]{64})$')
    if ($digestLines.Count -ne 1 -or $digestLines[0].Matches[0].Groups[1].Value.ToLowerInvariant() -ne $Expected) {
        throw 'Unexpected release certificate; do not distribute.'
    }
    $hash = (Get-FileHash -LiteralPath $signed -Algorithm SHA256).Hash.ToLowerInvariant()
    "$hash  j-connect-germany.apk" | Set-Content -Encoding ascii (Join-Path $out 'SHA256SUMS.txt')
    $fingerprint = (($Expected -split '(..)' | Where-Object { $_ -ne '' }) -join ':').ToUpperInvariant()
    $statement = @(@{ relation=@('delegate_permission/common.handle_all_urls'); target=@{ namespace='android_app'; package_name='com.jconnectglobal.germany'; sha256_cert_fingerprints=@($fingerprint) } })
    $json = ConvertTo-Json -InputObject $statement -Depth 6
    [IO.File]::WriteAllText((Join-Path $out 'assetlinks.candidate.json'), $json, [Text.UTF8Encoding]::new($false))
    Write-Output 'Signature and fingerprint verified. Candidate only; device and HTTPS association tests required before public release.'
} catch {
    if (Test-Path -LiteralPath $signed) { Remove-Item -LiteralPath $signed -Force }
    throw
} finally {
    if (Test-Path -LiteralPath $aligned) { Remove-Item -LiteralPath $aligned -Force }
}
 -or (Get-FileHash -LiteralPath $apk -Algorithm SHA256).Hash.ToLowerInvariant() -ne $expectedApkHash) {
    throw 'Unsigned build artifact hash mismatch; stop.'
}
$key = (Resolve-Path -LiteralPath $Keystore).Path
$repo = (Resolve-Path -LiteralPath (Join-Path $PSScriptRoot '..')).Path
if ($key.StartsWith($repo + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) {
    throw 'Keep the release keystore outside the Git repository.'
}
$apksigner = Join-Path $BuildTools 'apksigner.bat'
$aapt = Join-Path $BuildTools 'aapt.exe'
$zipalign = Join-Path $BuildTools 'zipalign.exe'
foreach ($tool in @($apksigner,$aapt,$zipalign)) { if (!(Test-Path -LiteralPath $tool -PathType Leaf)) { throw "Missing $tool" } }
$badging = & $aapt dump badging $apk
if ($LASTEXITCODE -ne 0 -or ($badging -join "`n") -notmatch "package: name='com\.jconnectglobal\.germany'") {
    throw 'Expected production APK identity, not a QA or unrelated package.'
}
if (Test-Path -LiteralPath $OutputDir) { throw 'Use a new empty output directory; no overwrite.' }
$out = [IO.Path]::GetFullPath($OutputDir)
if ($out.StartsWith($repo + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) {
    throw 'Keep signed release output outside the Git repository.'
}
New-Item -ItemType Directory -Path $out | Out-Null
$aligned = Join-Path $out 'aligned-unsigned.apk'
$signed = Join-Path $out 'j-connect-germany.apk'
try {
    & $zipalign -p -f 4 $apk $aligned
    if ($LASTEXITCODE -ne 0) { throw 'zipalign failed' }
    # apksigner prompts for passwords; never pass them in arguments or write them to a file.
    & $apksigner sign --ks $key --ks-key-alias $Alias --out $signed $aligned
    if ($LASTEXITCODE -ne 0) { throw 'Signing failed' }
    $report = & $apksigner verify --verbose --print-certs $signed
    if ($LASTEXITCODE -ne 0) { throw 'APK verification failed' }
    $digestLines = @($report | Select-String '^Signer #\d+ certificate SHA-256 digest: ([0-9a-fA-F]{64})$')
    if ($digestLines.Count -ne 1 -or $digestLines[0].Matches[0].Groups[1].Value.ToLowerInvariant() -ne $Expected) {
        throw 'Unexpected release certificate; do not distribute.'
    }
    $hash = (Get-FileHash -LiteralPath $signed -Algorithm SHA256).Hash.ToLowerInvariant()
    "$hash  j-connect-germany.apk" | Set-Content -Encoding ascii (Join-Path $out 'SHA256SUMS.txt')
    $fingerprint = (($Expected -split '(..)' | Where-Object { $_ -ne '' }) -join ':').ToUpperInvariant()
    $statement = @(@{ relation=@('delegate_permission/common.handle_all_urls'); target=@{ namespace='android_app'; package_name='com.jconnectglobal.germany'; sha256_cert_fingerprints=@($fingerprint) } })
    $json = ConvertTo-Json -InputObject $statement -Depth 6
    [IO.File]::WriteAllText((Join-Path $out 'assetlinks.candidate.json'), $json, [Text.UTF8Encoding]::new($false))
    Write-Output 'Signature and fingerprint verified. Candidate only; device and HTTPS association tests required before public release.'
} catch {
    if (Test-Path -LiteralPath $signed) { Remove-Item -LiteralPath $signed -Force }
    throw
} finally {
    if (Test-Path -LiteralPath $aligned) { Remove-Item -LiteralPath $aligned -Force }
}
