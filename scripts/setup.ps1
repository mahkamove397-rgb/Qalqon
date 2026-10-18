$ErrorActionPreference = "Stop"
Set-Location (Join-Path $PSScriptRoot "..")
if (Test-Path ".env") { throw ".env mavjud. Eski sozlamalarni avtomatik almashtirmaymiz." }
if (Test-Path "backend/.env") { throw "backend/.env mavjud. Avval mavjud sozlamalarni tekshiring." }
$bytes = New-Object byte[] 32
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
$rng.GetBytes($bytes)
$dbPassword = [Convert]::ToBase64String($bytes).Replace('+','a').Replace('/','b').Replace('=','c')
[IO.File]::WriteAllText((Join-Path (Get-Location) ".env"), "POSTGRES_PASSWORD=$dbPassword`n")
$backendEnv = "DATABASE_URL=postgresql://qalqon:$dbPassword@localhost:5432/qalqon?schema=public`nPORT=4000`nNODE_ENV=development`nTRUST_PROXY=0`nSESSION_HOURS=8`n"
[IO.File]::WriteAllText((Join-Path (Get-Location) "backend/.env"), $backendEnv)
$rng.Dispose()
Write-Host "Mahalliy baza sozlamalari yaratildi. Ularni chatga yoki Git'ga yubormang."
