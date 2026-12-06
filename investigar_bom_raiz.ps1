$session = New-Object Microsoft.PowerShell.Commands.WebRequestSession
$loginData = @{usr = 'Administrator'; pwd = 'admin'} | ConvertTo-Json
Invoke-WebRequest -Uri "http://localhost:8000/api/method/login" -Method POST -Body $loginData -ContentType "application/json" -WebSession $session -UseBasicParsing | Out-Null

# Caso 1: Intentar con porcentaje 0 y cantidad entera
$testData1 = @{
    item = "Crl-012"
    quantity = 1
    uom = "Nos."
    is_active = 1
    company = "manis castle"
    buying_price_list = "Compra estandar"
    currency = "COP"
    process_loss_percentage = 0
    process_loss_qty = 1
    items = @(@{item_code = "ALM-001"; qty = 1; uom = "Kg"})
} | ConvertTo-Json -Depth 10

Write-Host "--- Probando con porcentaje 0 y cantidad 1 ---"
try {
    $res = Invoke-WebRequest -Uri "http://localhost:8000/api/resource/BOM" -Method POST -Body $testData1 -ContentType "application/json" -WebSession $session -UseBasicParsing
    Write-Host "ÉXITO: " $res.Content
} catch {
    $stream = $_.Exception.Response.GetResponseStream()
    $reader = New-Object System.IO.StreamReader($stream)
    Write-Host "ERROR: " $reader.ReadToEnd()
}

# Caso 2: Intentar con cantidad 0 y porcentaje que de entero (Ej: 100%)
$testData2 = @{
    item = "Crl-012"
    quantity = 1
    uom = "Nos."
    is_active = 1
    company = "manis castle"
    buying_price_list = "Compra estandar"
    currency = "COP"
    process_loss_percentage = 100
    process_loss_qty = 0
    items = @(@{item_code = "ALM-001"; qty = 1; uom = "Kg"})
} | ConvertTo-Json -Depth 10

Write-Host "`n--- Probando con porcentaje 100% y cantidad 0 ---"
try {
    $res = Invoke-WebRequest -Uri "http://localhost:8000/api/resource/BOM" -Method POST -Body $testData2 -ContentType "application/json" -WebSession $session -UseBasicParsing
    Write-Host "ÉXITO: " $res.Content
} catch {
    $stream = $_.Exception.Response.GetResponseStream()
    $reader = New-Object System.IO.StreamReader($stream)
    Write-Host "ERROR: " $reader.ReadToEnd()
}
