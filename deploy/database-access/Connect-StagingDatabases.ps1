param(
    [Parameter(Mandatory=$true)]
    [ValidateSet('nizar','basem','abdullah_sh','moe')][string]$Developer,
    [Parameter(Mandatory=$true)][string]$KeyPath
)
$ErrorActionPreference = 'Stop'
if (-not (Test-Path -LiteralPath $KeyPath -PathType Leaf)) { throw 'Private key file is missing' }
$account = 'efdb_' + $Developer
# Credential output is captured privately in memory, never logged or written.
$raw = & ssh -T -o IdentitiesOnly=yes -i $KeyPath "$account@57.131.165.60" credentials
if ($LASTEXITCODE -ne 0) { throw 'Verified SSH onboarding is required' }
$settings = ($raw -join "`n") | ConvertFrom-Json
$forwards = @()
foreach ($item in @(@('postgres',15432,5432),@('mongo',27018,27017),@('qdrant',16333,6333))) {
    $address = $settings.targets.($item[0])
    if ($address -notmatch '^172\.(19|20)\.0\.\d+$') { throw 'Unexpected private target; contact the operator' }
    $forwards += @('-L', ('127.0.0.1:{0}:{1}:{2}' -f $item[1],$address,$item[2]))
}
$raw = $null; $settings = $null
Write-Output 'Private tunnels: PostgreSQL 127.0.0.1:15432; MongoDB 127.0.0.1:27018; Qdrant http://127.0.0.1:16333/dashboard'
Write-Output 'Keep this terminal open; Ctrl+C closes all three tunnels.'
& ssh -N -T -o IdentitiesOnly=yes -o ExitOnForwardFailure=yes -o ServerAliveInterval=30 -i $KeyPath @forwards "$account@57.131.165.60"
