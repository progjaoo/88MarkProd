$ErrorActionPreference = 'Stop'
$workspace = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$envFile = Join-Path $workspace '.env'
$vaultBytes = New-Object byte[] 32
$generator = [Security.Cryptography.RandomNumberGenerator]::Create()
try { $generator.GetBytes($vaultBytes) } finally { $generator.Dispose() }
$vaultKey = [Convert]::ToBase64String($vaultBytes).TrimEnd('=').Replace('+','-').Replace('/','_')
if (Test-Path -LiteralPath $envFile) {
  $content = [IO.File]::ReadAllText($envFile)
  if ($content -notmatch '(?m)^VAULT_MASTER_KEY=') {
    [IO.File]::AppendAllText($envFile, "`nVAULT_MASTER_KEY=$vaultKey`n")
    Write-Output 'Chave local do cofre adicionada; as demais configurações foram preservadas.'
  } else {
    Write-Output 'O arquivo .env já está configurado; nenhuma chave foi alterada.'
  }
  exit 0
}
$secretBytes = New-Object byte[] 32
$generator = [Security.Cryptography.RandomNumberGenerator]::Create()
try { $generator.GetBytes($secretBytes) } finally { $generator.Dispose() }
$secret = -join ($secretBytes | ForEach-Object { $_.ToString('x2') })
[IO.File]::WriteAllText($envFile, "POSTGRES_PASSWORD=$secret`nAPP_PORT=8088`nPUBLIC_ORIGIN=http://127.0.0.1:8088`nCOOKIE_SECURE=false`nVAULT_MASTER_KEY=$vaultKey`n")
Write-Output 'Ambiente configurado. Execute docker compose up -d --build.'
