# Configuracion
$ERPNEXT_URL = "http://localhost:8000"

# Login a ERPNext
$session = New-Object Microsoft.PowerShell.Commands.WebRequestSession
$loginData = @{usr = 'Administrator'; pwd = 'admin'} | ConvertTo-Json
Invoke-WebRequest -Uri "$ERPNEXT_URL/api/method/login" -Method POST -Body $loginData -ContentType "application/json" -WebSession $session -UseBasicParsing | Out-Null

# Obtener todos los items
$response = Invoke-WebRequest -Uri "$ERPNEXT_URL/api/resource/Item?fields=[%22item_code%22,%22item_name%22,%22item_group%22]&limit_page_length=500" -Method GET -WebSession $session -UseBasicParsing
$data = $response.Content | ConvertFrom-Json

Write-Host "Total items en ERPNext: $($data.data.Count)"

# Items que deben estar (según CSV)
$expectedGroups = @("Materia prima", "Cereales", "Dulces", "Frutos Secos", "Galletas", "Mani", "Snacks", "Turrones")

# Identificar items extra
$extraItems = $data.data | Where-Object { $expectedGroups -notcontains $_.item_group }

Write-Host "`nItems extra (no deberían estar):"
$extraItems | ForEach-Object {
    Write-Host "$($_.item_code) - $($_.item_name) - $($_.item_group)"
}

# Identificar items de Materia prima extra
$mpItems = $data.data | Where-Object { $_.item_group -eq "Materia prima" }
Write-Host "`nItems de Materia prima (total: $($mpItems.Count), esperados: 36):"
$mpItems | ForEach-Object {
    Write-Host "$($_.item_code) - $($_.item_name)"
}

# Preguntar si desea eliminar items extra
if ($extraItems.Count -gt 0) {
    Write-Host "`n¿Desea eliminar los $($extraItems.Count) items extra? (S/N)"
    $confirm = Read-Host
    if ($confirm -eq "S" -or $confirm -eq "s") {
        foreach ($item in $extraItems) {
            try {
                $deleteResponse = Invoke-WebRequest -Uri "$ERPNEXT_URL/api/resource/Item/$($item.item_code)" -Method DELETE -WebSession $session -UseBasicParsing -ErrorAction SilentlyContinue
                if ($deleteResponse.StatusCode -eq 202) {
                    Write-Host "[ELIMINADO] $($item.item_code) - $($item.item_name)"
                } else {
                    Write-Host "[ERROR] No se pudo eliminar $($item.item_code)"
                }
            } catch {
                Write-Host "[ERROR] Eliminando $($item.item_code): $_"
            }
        }
    }
}
