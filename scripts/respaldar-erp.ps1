<#
.SYNOPSIS
  Respaldo local de bases de datos para Mani's Castle ERP (ERPNext MariaDB + PostgreSQL BFF).
.DESCRIPTION
  Guarda copias comprimidas con fecha en ./backups/ y conserva los últimos 14 respaldos.
  Uso manual: powershell -ExecutionPolicy Bypass -File .\scripts\respaldar-erp.ps1
#>

$ErrorActionPreference = 'Stop'
$rootDir = Split-Path -Parent $PSScriptRoot
$backupDir = Join-Path $rootDir 'backups'
New-Item -ItemType Directory -Force -Path $backupDir | Out-Null

$stamp = Get-Date -Format 'yyyy-MM-dd_HH-mm'
Write-Host "[1/3] Respaldando PostgreSQL (erp_bff)..." -ForegroundColor Cyan
$pgDest = Join-Path $backupDir "postgres_erp_bff_$stamp.sql"
docker exec erp-postgres pg_dump -U erp_bff -d erp_bff | Out-File -FilePath $pgDest -Encoding utf8
Write-Host "  OK: $pgDest ($([Math]::Round((Get-Item $pgDest).Length / 1KB, 1)) KB)" -ForegroundColor Green

Write-Host "[2/3] Respaldando ERPNext (MariaDB via bench backup)..." -ForegroundColor Cyan
docker exec erpnext-app bench --site erp.frutossecos.local backup | Out-Null
$latestDb = (docker exec erpnext-app sh -c "ls -t /home/frappe/frappe-bench/sites/erp.frutossecos.local/private/backups/*-database.sql.gz | head -n 1").Trim()
if (-not $latestDb) {
  throw "No se encontró el archivo de respaldo generado por bench backup."
}
$erpDest = Join-Path $backupDir "erpnext_db_$stamp.sql.gz"
docker cp "erpnext-app:$latestDb" "$erpDest"
Write-Host "  OK: $erpDest ($([Math]::Round((Get-Item $erpDest).Length / 1MB, 2)) MB)" -ForegroundColor Green

Write-Host "[3/3] Limpiando respaldos antiguos (conservando los últimos 14 por motor)..." -ForegroundColor Cyan
Get-ChildItem -Path $backupDir -Filter 'postgres_erp_bff_*.sql' | Sort-Object LastWriteTime -Descending | Select-Object -Skip 14 | Remove-Item -Force -ErrorAction SilentlyContinue
Get-ChildItem -Path $backupDir -Filter 'erpnext_db_*.sql.gz' | Sort-Object LastWriteTime -Descending | Select-Object -Skip 14 | Remove-Item -Force -ErrorAction SilentlyContinue

Write-Host "`nRespaldo completado correctamente en: $backupDir" -ForegroundColor Green
