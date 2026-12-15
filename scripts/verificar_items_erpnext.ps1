# Configuracion
$ERPNEXT_URL = "http://localhost:8000"

# Login a ERPNext
$session = New-Object Microsoft.PowerShell.Commands.WebRequestSession
$loginData = @{usr = 'Administrator'; pwd = 'admin'} | ConvertTo-Json
Invoke-WebRequest -Uri "$ERPNEXT_URL/api/method/login" -Method POST -Body $loginData -ContentType "application/json" -WebSession $session -UseBasicParsing | Out-Null

# Obtener todos los items
$response = Invoke-WebRequest -Uri "$ERPNEXT_URL/api/resource/Item?fields=[%22item_code%22,%22item_name%22,%22item_group%22,%22is_stock_item%22,%22stock_uom%22,%22standard_rate%22]&limit_page_length=500" -Method GET -WebSession $session -UseBasicParsing
$data = $response.Content | ConvertFrom-Json

Write-Host "=== ITEMS EN ERPNEXT ==="
Write-Host "Total items: $($data.data.Count)`n"

# Agrupar por item_group
$groups = $data.data | Group-Object item_group | Sort-Object Name

foreach ($group in $groups) {
    Write-Host "`n=== $($group.Name) ($($group.Count) items) ==="
    $group.Group | Sort-Object item_code | ForEach-Object {
        $rate = if ($_.standard_rate) { $_.standard_rate } else { "0" }
        Write-Host "$($_.item_code) - $($_.item_name) - Stock: $($_.is_stock_item) - UOM: $($_.stock_uom) - Precio: $rate"
    }
}

# Resumen
Write-Host "`n=== RESUMEN ==="
Write-Host "Total items: $($data.data.Count)"
$groups | ForEach-Object {
    Write-Host "$($_.Name): $($_.Count)"
}
