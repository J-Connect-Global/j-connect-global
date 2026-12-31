$ErrorActionPreference = 'Stop'
$script = Join-Path $PSScriptRoot 'sign-release.ps1'
$tokens = $null
$errors = $null
$null = [System.Management.Automation.Language.Parser]::ParseFile($script, [ref]$tokens, [ref]$errors)
if ($errors.Count -ne 0) { throw ($errors | Out-String) }
$temp = Join-Path ([IO.Path]::GetTempPath()) ([Guid]::NewGuid().ToString())
New-Item -ItemType Directory -Path $temp | Out-Null
try {
    $apk = Join-Path $temp 'fixture.apk'
    [IO.File]::WriteAllText($apk, 'not an actual APK')
    $out = Join-Path $temp 'output'
    try {
        & $script -UnsignedApk $apk -Keystore (Join-Path $temp 'missing.jks') -Alias 'fixture' -ExpectedCertificateSha256 ('a' * 64) -ExpectedApkSha256 ('b' * 64) -OutputDir $out -BuildTools $temp
        throw 'Expected hash rejection but signing script returned'
    } catch {
        if ($_.Exception.Message -ne 'Unsigned build artifact hash mismatch; stop.') { throw }
    }
    if (Test-Path -LiteralPath $out) { throw 'Hash mismatch created output' }
    Write-Output 'Signing script parses and rejects invalid artifact before accessing any keystore.'
} finally {
    Remove-Item -LiteralPath $temp -Recurse -Force
}
