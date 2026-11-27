param(
  [Parameter(Mandatory = $true)][string]$Path,
  [switch]$RequireSigned
)
$ErrorActionPreference = 'Stop'
$target = (Resolve-Path -LiteralPath $Path).Path
$digest = (Get-FileHash -LiteralPath $target -Algorithm SHA256).Hash.ToLowerInvariant()
$checksumPath = Join-Path ([IO.Path]::GetDirectoryName($target)) 'SHA256SUMS.txt'
if (-not (Test-Path -LiteralPath $checksumPath)) { throw 'Missing SHA256SUMS.txt beside the executable.' }
$expected = $null
foreach ($line in Get-Content -LiteralPath $checksumPath) {
  if ($line -match '^([0-9a-fA-F]{64})\s+(.+)$' -and $Matches[2] -ceq [IO.Path]::GetFileName($target)) {
    if ($null -ne $expected) { throw 'Duplicate checksum entry.' }
    $expected = $Matches[1].ToLowerInvariant()
  }
}
if ($expected -ne $digest) { throw 'Executable checksum does not match SHA256SUMS.txt.' }
$signature = Get-AuthenticodeSignature -LiteralPath $target
if ($RequireSigned -and $signature.Status -ne 'Valid') { throw "Trusted signature required: $($signature.Status)." }
[ordered]@{
  file = [IO.Path]::GetFileName($target)
  sha256 = $digest
  checksumVerified = $true
  signature = [string]$signature.Status
  timestamped = $null -ne $signature.TimeStamperCertificate
} | ConvertTo-Json
