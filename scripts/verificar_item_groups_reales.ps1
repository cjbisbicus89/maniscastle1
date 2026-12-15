# Configuracion
$ERPNEXT_URL = "http://localhost:8000"

# Login a ERPNext
$session = New-Object Microsoft.PowerShell.Commands.WebRequestSession
$loginData = @{usr = 'Administrator'; pwd = 'admin'} | ConvertTo-Json
Invoke-WebRequest -Uri "$ERPNEXT_URL/api/method/login" -Method POST -Body $loginData -ContentType "application/json" -WebSession $session -UseBasicParsing | Out-Null

# Obtener todos los items sin filtro
$response = Invoke-WebRequest -Uri "$ERPNEXT_URL/api/resource/Item?fields=[%22item_code%22,%22item_name%22,%22item_group%22]&limit_page_length=500" -Method GET -WebSession $session -UseBasicParsing
$data = $response.Content | ConvertFrom-Json

Write-Host "=== VERIFICACION DE ITEM GROUPS REALES ==="
Write-Host "Total items: $($data.data.Count)`n"

# Agrupar por item_group real
$groups = $data.data | Group-Object item_group | Sort-Object Name

foreach ($group in $groups) {
    Write-Host "=== $($group.Name) ($($group.Count) items) ==="
    $group.Group | Select-Object -First 5 | ForEach-Object {
        Write-Host "$($_.item_code) - $($_.item_name)"
    }
    if ($group.Count -gt 5) {
        Write-Host "... y $($group.Count - 5) más"
    }
}

# Verificar items que deberían ser PT pero están en MP
$ptPrefixes = @("Crl-", "Dlc-", "FtS-", "Gll-", "Mn-", "Snk-", "Trn-")
$ptItemsInMP = $data.data | Where-Object { $ptPrefixes -contains $_.item_code.Substring(0,4) -and $_.item_group -eq "Materia prima" }

if ($ptItemsInMP.Count -gt 0) {
    Write-Host "`n=== ITEMS PT EN MATERIA PRIMA (INCORRECTO) ==="
    $ptItemsInMP | ForEach-Object {
        Write-Host "$($_.item_code) - $($_.item_name) - Grupo: $($_.item_group)"
    }
} else {
    Write-Host "`n✅ No hay items PT en Materia prima"
}
