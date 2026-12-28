# Respaldo oficial local para migracion al PC de Mani's Castle S.A.S.
# Genera copias completas con fecha/hora de PostgreSQL (BFF, Usuarios, Rutas, Correos)
# y Base de Datos del ERP (Productos, Stock, Compras, Lotes, Produccion, Ventas) en .\backups\

$ErrorActionPreference = 'Stop'
$stamp = Get-Date -Format 'yyyy-MM-dd_HH-mm-ss'
$backupDir = Join-Path (Split-Path -Parent $PSScriptRoot) "backups\respaldo_$stamp"
New-Item -ItemType Directory -Path $backupDir -Force | Out-Null

Write-Host "=== Iniciando Respaldo Oficial Mani's Castle ($stamp) ===" -ForegroundColor Green

# 1. Respaldo PostgreSQL (BFF)
$pgFile = Join-Path $backupDir "postgres_erp_bff.sql"
docker exec erp-postgres pg_dump -U erp_bff -d erp_bff > $pgFile
Write-Host "[OK] PostgreSQL respaldado: $pgFile ($((Get-Item $pgFile).Length) bytes)"

# 2. Respaldo oficial de la base de datos del ERP (bench backup)
docker exec erpnext-app bench --site erp.frutossecos.local backup | Out-Null
$latestSql = (docker exec erpnext-app sh -c "ls -t /home/frappe/frappe-bench/sites/erp.frutossecos.local/private/backups/*-database.sql.gz | head -n 1").Trim()
$erpFile = Join-Path $backupDir "erp_database.sql.gz"
docker cp "erpnext-app:$latestSql" $erpFile
Write-Host "[OK] Base de datos ERP respaldada: $erpFile ($((Get-Item $erpFile).Length) bytes)"

Write-Host "`nRespaldo completado en: $backupDir" -ForegroundColor Cyan
Write-Host "NOTA: La carpeta backups/ esta excluida de Git por seguridad." -ForegroundColor Yellow
