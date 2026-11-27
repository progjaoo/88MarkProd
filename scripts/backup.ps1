param([string]$Destination)
$ErrorActionPreference = 'Stop'
$workspace = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
if (-not $Destination) { $Destination = Join-Path $workspace ('backups\' + (Get-Date -Format 'yyyyMMdd-HHmmss')) }
$target = [IO.Path]::GetFullPath($Destination)
New-Item -ItemType Directory -Force -Path $target | Out-Null
Push-Location $workspace
try {
  & docker compose exec -T db pg_dump -U marketing88 -d marketing88 -Fc -f /tmp/marketing88-backup.dump
  if ($LASTEXITCODE -ne 0) { throw 'Falha ao exportar o banco.' }
  & docker compose cp db:/tmp/marketing88-backup.dump (Join-Path $target 'database.dump')
  if ($LASTEXITCODE -ne 0) { throw 'Falha ao copiar o banco.' }
  & docker compose exec -T app tar -czf /tmp/marketing88-uploads.tar.gz -C /app/uploads .
  if ($LASTEXITCODE -ne 0) { throw 'Falha ao exportar os anexos.' }
  & docker compose cp app:/tmp/marketing88-uploads.tar.gz (Join-Path $target 'uploads.tar.gz')
  if ($LASTEXITCODE -ne 0) { throw 'Falha ao copiar os anexos.' }
  $manifest = @{ version = 1; createdAt = [DateTime]::UtcNow.ToString('o'); database = 'marketing88'; files = @{} }
  foreach ($name in @('database.dump','uploads.tar.gz')) { $manifest.files[$name] = (Get-FileHash -LiteralPath (Join-Path $target $name) -Algorithm SHA256).Hash }
  $manifest | ConvertTo-Json -Depth 5 | Set-Content -LiteralPath (Join-Path $target 'manifest.json') -Encoding utf8
  Write-Output "Backup completo salvo em: $target"
} finally { Pop-Location }
