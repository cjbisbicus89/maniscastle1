<#
.SYNOPSIS
  Registra la tarea programada diaria (8:00 PM) en Windows para respaldar Mani's Castle ERP.
.DESCRIPTION
  Detecta automáticamente la carpeta actual del proyecto y programa scripts\respaldar-erp.ps1.
  Uso: powershell -ExecutionPolicy Bypass -File .\scripts\activar-respaldo-diario.ps1
#>

$ErrorActionPreference = 'Stop'
$taskName = 'ManisCastle_ERP_Backup_Diario'
$scriptPath = Join-Path $PSScriptRoot 'respaldar-erp.ps1'

if (-not (Test-Path $scriptPath)) {
  throw "No se encontró $scriptPath"
}

$action = New-ScheduledTaskAction `
  -Execute 'powershell.exe' `
  -Argument "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File `"$scriptPath`""

$trigger = New-ScheduledTaskTrigger -Daily -At '20:00'

$settings = New-ScheduledTaskSettingsSet `
  -StartWhenAvailable `
  -AllowStartIfOnBatteries `
  -DontStopIfOnBatteries `
  -ExecutionTimeLimit (New-TimeSpan -Minutes 15)

Register-ScheduledTask `
  -TaskName $taskName `
  -Action $action `
  -Trigger $trigger `
  -Settings $settings `
  -Description "Respaldo diario automatico de Mani's Castle ERP (ERPNext MariaDB + PostgreSQL BFF)" `
  -Force | Out-Null

Write-Host "Tarea programada '$taskName' activada correctamente (todos los dias a las 8:00 PM)." -ForegroundColor Green
Write-Host "Script configurado: $scriptPath" -ForegroundColor Cyan
