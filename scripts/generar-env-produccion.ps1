<#
.SYNOPSIS
  Genera un archivo .env de producción con claves criptográficas fuertes para Mani's Castle ERP.
.DESCRIPTION
  Crea .env.produccion (ignorado por Git) con JWT_SECRET de 64 caracteres y contraseñas aleatorias
  seguras para MariaDB, PostgreSQL y Administrator, además de NODE_ENV=production (desactiva Swagger).
  Úsalo únicamente en el PC servidor de la empresa antes de levantar Docker por primera vez.
#>

param(
  [string]$OutputPath = (Join-Path (Split-Path $PSScriptRoot -Parent) ".env.produccion"),
  [string]$ServerIp = "localhost"
)

$ErrorActionPreference = "Stop"

function New-CryptoSecret {
  param([int]$Length = 32)
  $chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789"
  $bytes = New-Object byte[] $Length
  $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
  $rng.GetBytes($bytes)
  $rng.Dispose()
  $sb = New-Object System.Text.StringBuilder
  foreach ($b in $bytes) {
    [void]$sb.Append($chars[$b % $chars.Length])
  }
  return $sb.ToString()
}

$jwtSecret = New-CryptoSecret -Length 64
$mysqlRoot = New-CryptoSecret -Length 24
$mysqlPass = New-CryptoSecret -Length 24
$pgPass    = New-CryptoSecret -Length 24
$adminPass = "MC@" + (New-CryptoSecret -Length 14)

$content = @"
# ==============================================================================
# MANI'S CASTLE S.A.S. — CONFIGURACIÓN DE PRODUCCIÓN (NO SUBIR A GIT)
# Generado automáticamente el $(Get-Date -Format "yyyy-MM-dd HH:mm:ss")
# ==============================================================================
NODE_ENV=production
ENABLE_SWAGGER=false

# Sitio y seguridad JWT
SITE_NAME=erp.frutossecos.local
JWT_SECRET=$jwtSecret

# Base de datos ERP (MariaDB — solo accesible en 127.0.0.1)
MYSQL_ROOT_PASSWORD=$mysqlRoot
MYSQL_DATABASE=erpnext
MYSQL_USER=erpnext
MYSQL_PASSWORD=$mysqlPass

# Base de datos BFF / RBAC / Auditoría (PostgreSQL — solo accesible en 127.0.0.1)
PG_DATABASE=erp_bff
PG_USER=erp_bff
PG_PASSWORD=$pgPass

# Contraseña inicial del Administrador (guárdala en un lugar seguro)
ADMIN_PASSWORD=$adminPass

# Seguridad de inicio de sesión
MAX_LOGIN_ATTEMPTS=5
LOGIN_LOCKOUT_MINUTES=15
RESET_CODE_TTL_MINUTES=15

# Puertos y URL pública del servidor en la red local de la empresa
FRONTEND_PORT=3001
NEXT_PUBLIC_API_URL=http://${ServerIp}:3000
CORS_ORIGINS=http://${ServerIp}:3001
"@

[System.IO.File]::WriteAllText($OutputPath, $content, [System.Text.UTF8Encoding]::new($false))

Write-Host ""
Write-Host "Archivo de producción generado correctamente en:" -ForegroundColor Green
Write-Host "  $OutputPath" -ForegroundColor Cyan
Write-Host ""
Write-Host "Pasos en el PC servidor de Mani's Castle:" -ForegroundColor Yellow
Write-Host "  1. Renombra .env.produccion a .env"
Write-Host "  2. Ejecuta: docker compose up -d --build"
Write-Host "  3. Guarda ADMIN_PASSWORD en un gestor seguro (no compartir por WhatsApp/correo)."
Write-Host ""
