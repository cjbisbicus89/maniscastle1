$session = New-Object Microsoft.PowerShell.Commands.WebRequestSession
$loginData = @{usr = 'Administrator'; pwd = 'admin'} | ConvertTo-Json
Invoke-WebRequest -Uri "http://localhost:8000/api/method/login" -Method POST -Body $loginData -ContentType "application/json" -WebSession $session -UseBasicParsing | Out-Null

$testData = @{
    item = "Crl-010"
    quantity = 100
    uom = "Nos."
    description = "Test process loss"
    is_active = 1
    is_default = 0
    with_operations = 0
    company = "manis castle"
    allow_alternative_item = 0
    buying_price_list = "Compra estandar"
    currency = "COP"
    process_loss_percentage = 1
    process_loss_qty = 0
    items = @(
        @{
            item_code = "ALM-001"
            item_name = "Almendra Dulce x 3 kilos"
            qty = 1
            uom = "Kg"
            stock_qty = 1
            rate = 8333.33
            do_not_explode = 0
            allow_alternative_item = 0
            include_item_in_manufacturing = 1
        }
    )
} | ConvertTo-Json -Depth 10

try {
    $response = Invoke-WebRequest -Uri "http://localhost:8000/api/resource/BOM" -Method POST -Body $testData -ContentType "application/json" -WebSession $session -UseBasicParsing
    Write-Host "Success:"
    Write-Host $response.Content
} catch {
    Write-Host "Error:"
    $stream = $_.Exception.Response.GetResponseStream()
    $reader = New-Object System.IO.StreamReader($stream)
    $responseBody = $reader.ReadToEnd()
    Write-Host $responseBody
}
