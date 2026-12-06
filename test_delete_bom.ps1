$session = New-Object Microsoft.PowerShell.Commands.WebRequestSession
$loginData = @{usr = 'Administrator'; pwd = 'admin'} | ConvertTo-Json
Invoke-WebRequest -Uri "http://localhost:8000/api/method/login" -Method POST -Body $loginData -ContentType "application/json" -WebSession $session -UseBasicParsing | Out-Null

# Intentar obtener un BOM existente primero
Write-Host "--- Obteniendo lista de BOMs ---"
try {
    $response = Invoke-WebRequest -Uri "http://localhost:8000/api/resource/BOM?limit_page_length=5" -Method GET -WebSession $session -UseBasicParsing
    $data = $response.Content | ConvertFrom-Json
    if ($data.data -and $data.data.Count -gt 0) {
        $bomName = $data.data[0].name
        Write-Host "BOM encontrado: $bomName"
        
        # Intentar eliminar el BOM
        Write-Host "`n--- Intentando eliminar BOM: $bomName ---"
        try {
            $deleteResponse = Invoke-WebRequest -Uri "http://localhost:8000/api/resource/BOM/$bomName" -Method DELETE -WebSession $session -UseBasicParsing
            Write-Host "ÉXITO: BOM eliminado"
            Write-Host $deleteResponse.Content
        } catch {
            $stream = $_.Exception.Response.GetResponseStream()
            $reader = New-Object System.IO.StreamReader($stream)
            $responseBody = $reader.ReadToEnd()
            Write-Host "ERROR al eliminar:"
            Write-Host $responseBody
        }
    } else {
        Write-Host "No se encontraron BOMs para probar"
    }
} catch {
    Write-Host "ERROR al obtener BOMs:"
    Write-Host $_.Exception.Message
}
