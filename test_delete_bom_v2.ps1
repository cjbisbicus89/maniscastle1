$session = New-Object Microsoft.PowerShell.Commands.WebRequestSession
$loginData = @{usr = 'Administrator'; pwd = 'admin'} | ConvertTo-Json
Invoke-WebRequest -Uri "http://localhost:8000/api/method/login" -Method POST -Body $loginData -ContentType "application/json" -WebSession $session -UseBasicParsing | Out-Null

$bomName = "BOM-ALM-001-001"

Write-Host "--- Intentando cancelar BOM si está enviada: $bomName ---"
try {
    # Intentar cancelar (docstatus 2)
    $cancelData = @{docstatus = 2} | ConvertTo-Json
    $cancelRes = Invoke-WebRequest -Uri "http://localhost:8000/api/resource/BOM/$bomName" -Method PUT -Body $cancelData -ContentType "application/json" -WebSession $session -UseBasicParsing
    Write-Host "Cancelado exitosamente"
} catch {
    Write-Host "No se pudo cancelar o ya estaba cancelada: $($_.Exception.Message)"
}

Write-Host "`n--- Intentando eliminar BOM: $bomName ---"
try {
    $deleteResponse = Invoke-WebRequest -Uri "http://localhost:8000/api/resource/BOM/$bomName" -Method DELETE -WebSession $session -UseBasicParsing
    Write-Host "ÉXITO: BOM eliminado"
} catch {
    $stream = $_.Exception.Response.GetResponseStream()
    $reader = New-Object System.IO.StreamReader($stream)
    $responseBody = $reader.ReadToEnd()
    Write-Host "ERROR al eliminar:"
    Write-Host $responseBody
}
