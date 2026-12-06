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

# Contar por item_group
$groups = $data.data | Group-Object item_group
foreach ($group in $groups) {
    Write-Host "$($group.Name): $($group.Count)"
}

# Mostrar primeros 20 items
Write-Host "`nPrimeros 20 items:"
$data.data | Select-Object -First 20 | ForEach-Object {
    Write-Host "$($_.item_code) - $($_.item_name) - $($_.item_group)"
}
