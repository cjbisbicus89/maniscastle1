# Configuracion
$ERPNEXT_URL = "http://localhost:8000"

# Login a ERPNext
$session = New-Object Microsoft.PowerShell.Commands.WebRequestSession
$loginData = @{usr = 'Administrator'; pwd = 'admin'} | ConvertTo-Json
Invoke-WebRequest -Uri "$ERPNEXT_URL/api/method/login" -Method POST -Body $loginData -ContentType "application/json" -WebSession $session -UseBasicParsing | Out-Null

# Verificar items PT específicos por item_group
$groups = @("Cereales", "Dulces", "Frutos Secos", "Galletas", "Mani", "Snacks", "Turrones")

Write-Host "=== VERIFICACION DE ITEMS PT POR GRUPO ===`n"

foreach ($group in $groups) {
    $response = Invoke-WebRequest -Uri "$ERPNEXT_URL/api/resource/Item?filters=[{%22item_group%22:%22$group%22}]&fields=[%22item_code%22,%22item_name%22,%22item_group%22]&limit_page_length=100" -Method GET -WebSession $session -UseBasicParsing
    $data = $response.Content | ConvertFrom-Json
    
    Write-Host "=== $group ==="
    Write-Host "Items encontrados: $($data.data.Count)"
    if ($data.data.Count -gt 0) {
        $data.data | ForEach-Object {
            Write-Host "$($_.item_code) - $($_.item_name)"
        }
    } else {
        Write-Host "NO SE ENCONTRARON ITEMS EN ESTE GRUPO"
    }
    Write-Host ""
}

# Verificar si los Item Groups existen
Write-Host "`n=== VERIFICACION DE ITEM GROUPS ==="
$response = Invoke-WebRequest -Uri "$ERPNEXT_URL/api/resource/Item%20Group?fields=[%22item_group_name%22]&limit_page_length=50" -Method GET -WebSession $session -UseBasicParsing
$groupsData = $response.Content | ConvertFrom-Json

Write-Host "Item Groups en ERPNext:"
$groupsData.data | ForEach-Object {
    Write-Host "- $($_.item_group_name)"
}
