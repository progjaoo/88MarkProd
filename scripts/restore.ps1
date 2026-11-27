param([Parameter(Mandatory=$true)][string]$BackupDirectory,[switch]$ReplaceCurrentData)
$ErrorActionPreference = 'Stop'
if (-not $ReplaceCurrentData) { throw 'A restauração substitui o banco atual. Revise o backup e use -ReplaceCurrentData para executar.' }
$workspace = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$source = [IO.Path]::GetFullPath($BackupDirectory)
$manifest = Get-Content -LiteralPath (Join-Path $source 'manifest.json') -Raw | ConvertFrom-Json
foreach ($name in @('database.dump','uploads.tar.gz')) {
  $path = Join-Path $source $name
  if ((Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash -ne $manifest.files.$name) { throw "O arquivo $name não corresponde ao manifesto." }
}
Push-Location $workspace
try {
  & docker compose cp (Join-Path $source 'database.dump') db:/tmp/marketing88-restore.dump
  if ($LASTEXITCODE -ne 0) { throw 'Falha ao copiar o banco de restauração.' }
  & docker compose cp (Join-Path $source 'uploads.tar.gz') app:/tmp/marketing88-restore.tar.gz
  if ($LASTEXITCODE -ne 0) { throw 'Falha ao copiar os anexos de restauração.' }
  $entries = & docker compose exec -T app tar -tzf /tmp/marketing88-restore.tar.gz
  if ($LASTEXITCODE -ne 0 -or ($entries | Where-Object { $_ -match '(^/|(^|/)\.\.(/|$))' })) { throw 'O arquivo de anexos contém caminhos inválidos.' }
  & docker compose stop app
  if ($LASTEXITCODE -ne 0) { throw 'Falha ao parar a aplicação.' }
  & docker compose exec -T db pg_restore -U marketing88 -d marketing88 --clean --if-exists --no-owner --exit-on-error /tmp/marketing88-restore.dump
  if ($LASTEXITCODE -ne 0) { throw 'Falha na restauração. A aplicação foi mantida parada; confira o erro antes de iniciar.' }
  & docker compose run --rm --no-deps --volume "${source}:/restore:ro" --entrypoint tar app -xzf /restore/uploads.tar.gz -C /app/uploads
  if ($LASTEXITCODE -ne 0) { throw 'Banco restaurado, mas houve falha ao restaurar os anexos. A aplicação foi mantida parada.' }
  & docker compose start app
  if ($LASTEXITCODE -ne 0) { throw 'Falha ao iniciar a aplicação após a restauração.' }
  Write-Output 'Banco e anexos restaurados. Verifique docker compose ps e abra a aplicação.'
} finally { Pop-Location }
