$session = New-Object Microsoft.PowerShell.Commands.WebRequestSession
$loginData = @{usr = 'Administrator'; pwd = 'admin'} | ConvertTo-Json
Invoke-WebRequest -Uri "http://localhost:8000/api/method/login" -Method POST -Body $loginData -ContentType "application/json" -WebSession $session -UseBasicParsing | Out-Null

# Payload minimalista para actualización
$testData = @{
    item = "Crl-010"
    quantity = 100
    uom = "Nos."
    description = "Aros frúrales 250 LB"
    is_active = 1
    is_default = 0
    with_operations = 0
    company = "manis castle"
    allow_alternative_item = 0
    buying_price_list = "Compra estandar"
    currency = "COP"
    process_loss_percentage = 1
    process_loss_qty = 1
    items = @(
        @{
            item_code = "ALM-001"
            qty = 1
            uom = "Kg"
            rate = 8333.33
            include_item_in_manufacturing = 1
        }
    )
} | ConvertTo-Json -Depth 10

try {
    $res = Invoke-WebRequest -Uri "http://localhost:8000/api/resource/BOM/BOM-Crl-010-001" -Method PUT -Body $testData -ContentType "application/json" -WebSession $session -UseBasicParsing
    Write-Host "SUCCESS:"
    Write-Host $res.Content
} catch {
    Write-Host "ERROR:"
    $stream = $_.Exception.Response.GetResponseStream()
    $reader = New-Object System.IO.StreamReader($stream)
    Write-Host $reader.ReadToEnd()
}
