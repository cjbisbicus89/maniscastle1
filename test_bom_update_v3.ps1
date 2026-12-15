$log = "c:\ERP\bom_test.log"
"Starting test" | Out-File $log

$session = New-Object Microsoft.PowerShell.Commands.WebRequestSession
$loginData = @{usr = 'Administrator'; pwd = 'admin'} | ConvertTo-Json
$loginRes = Invoke-WebRequest -Uri "http://localhost:8000/api/method/login" -Method POST -Body $loginData -ContentType "application/json" -WebSession $session -UseBasicParsing
"Login Result: $($loginRes.StatusCode)" | Out-File $log -Append

try {
    $bomRes = Invoke-WebRequest -Uri "http://localhost:8000/api/resource/BOM/BOM-Crl-010-001" -Method GET -WebSession $session -UseBasicParsing
    "BOM found. Content: $($bomRes.Content)" | Out-File $log -Append
} catch {
    "BOM NOT FOUND or ERROR: $($_.Exception.Message)" | Out-File $log -Append
    return
}

$testData = @{
    item = "Crl-010"
    quantity = 100
    uom = "Nos."
    description = "Aros frúrales 250 LB UPDATED"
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
    "Attempting update..." | Out-File $log -Append
    $res = Invoke-WebRequest -Uri "http://localhost:8000/api/resource/BOM/BOM-Crl-010-001" -Method PUT -Body $testData -ContentType "application/json" -WebSession $session -UseBasicParsing
    "SUCCESS: $($res.Content)" | Out-File $log -Append
} catch {
    "ERROR UPDATING:" | Out-File $log -Append
    if ($_.Exception.Response) {
        $stream = $_.Exception.Response.GetResponseStream()
        $reader = New-Object System.IO.StreamReader($stream)
        $reader.ReadToEnd() | Out-File $log -Append
    } else {
        $_.Exception.Message | Out-File $log -Append
    }
}
"Test finished" | Out-File $log -Append
Get-Content $log
