# Docker writes progress to stderr; keep native stderr non-terminating and rely on explicit $LASTEXITCODE checks below.
$ErrorActionPreference = 'Continue'
$workspace = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
Push-Location $workspace
try {
  & docker compose up -d --build app
  if ($LASTEXITCODE -ne 0) { throw 'Falha ao iniciar a aplicação.' }
  $exists = & docker compose exec -T db psql -U marketing88 -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname='marketing88_test'"
  if ($LASTEXITCODE -ne 0) { throw 'Falha ao consultar os bancos.' }
  if (($exists -join '').Trim() -ne '1') {
    & docker compose exec -T db createdb -U marketing88 marketing88_test
    if ($LASTEXITCODE -ne 0) { throw 'Falha ao criar o banco de teste.' }
  }
  & docker compose exec -T -e UPLOAD_DIR=/tmp/marketing88-tests -e RESEND_API_KEY= -e MAIL_FROM= -e GOOGLE_DRIVE_CLIENT_ID= -e GOOGLE_DRIVE_CLIENT_SECRET= -e GOOGLE_CALENDAR_CLIENT_ID= -e GOOGLE_CALENDAR_CLIENT_SECRET= -e GOOGLE_PICKER_API_KEY= app sh -c 'export DATABASE_URL="${DATABASE_URL%/marketing88}/marketing88_test"; npm test'
  if ($LASTEXITCODE -ne 0) { throw 'A suíte de testes apresentou falhas.' }
} finally { Pop-Location }
