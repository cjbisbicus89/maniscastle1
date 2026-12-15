$ErrorActionPreference = "Stop"

# 1. Login
Write-Host "1. LOGIN"
$loginResp = Invoke-RestMethod -Uri "http://localhost:3000/auth/login" -Method POST -ContentType "application/json" -Body '{"email":"Administrator","password":"admin"}'
$token = $loginResp.data.accessToken
$headers = @{ "Authorization" = "Bearer $token"; "Content-Type" = "application/json" }

# 2. Crear Batch (Lote)
Write-Host "2. CREAR BATCH"
$timestamp = (Get-Date).ToString("yyyyMMddHHmmss")
$batchBody = @{
    batch_id = "BATCH-NATIVE-TEST-$timestamp"
    item = "MP-mixtura-x-2-kilos"
} | ConvertTo-Json
$batchResp = Invoke-RestMethod -Uri "http://localhost:3000/api/resource/Batch" -Method POST -Headers $headers -Body $batchBody
$batchId = $batchResp.name
Write-Host "Batch creado: $batchId"

# 3. Crear Purchase Order (PO)
Write-Host "3. CREAR PO"
$poBody = @{
    supplier = "PROVEEDOR TEST"
    transaction_date = (Get-Date).ToString("yyyy-MM-dd")
    schedule_date = (Get-Date).AddDays(7).ToString("yyyy-MM-dd")
    items = @(
        @{ item_code = "MP-mixtura-x-2-kilos"; qty = 10; rate = 5000; warehouse = "Bodega MP Principal - MC" }
    )
} | ConvertTo-Json -Depth 10
$poResp = Invoke-RestMethod -Uri "http://localhost:3000/api/resource/Purchase Order" -Method POST -Headers $headers -Body $poBody
$poId = $poResp.name
Write-Host "PO creada: $poId"

# Submit PO
Write-Host "SUBMIT PO"
$submitBody = @{ docstatus = 1 } | ConvertTo-Json
Invoke-RestMethod -Uri "http://localhost:3000/api/resource/Purchase Order/$poId" -Method PUT -Headers $headers -Body $submitBody | Out-Null
Write-Host "PO Submitida"

# 4. Crear Purchase Receipt (PR) en Borrador (Docstatus 0)
Write-Host "4. CREAR PR (Borrador)"
$prBody = @{
    supplier = "PROVEEDOR TEST"
    posting_date = (Get-Date).ToString("yyyy-MM-dd")
    purchase_order = $poId
    items = @(
        @{ 
            item_code = "MP-mixtura-x-2-kilos"
            qty = 10
            rate = 5000
            warehouse = "Bodega MP Principal - MC"
            purchase_order = $poId
            purchase_order_item = $poResp.items[0].name
            batch_no = $batchId 
        }
    )
} | ConvertTo-Json -Depth 10
$prResp = Invoke-RestMethod -Uri "http://localhost:3000/api/resource/Purchase Receipt" -Method POST -Headers $headers -Body $prBody
$prId = $prResp.name
Write-Host "PR creado (Borrador): $prId"

# 5. Crear Quality Inspection (QI) sobre la PR
Write-Host "5. CREAR QI"
$qiBody = @{
    inspection_type = "Incoming"
    reference_type = "Purchase Receipt"
    reference_name = $prId
    item_code = "MP-mixtura-x-2-kilos"
    report_date = (Get-Date).ToString("yyyy-MM-dd")
    sample_size = 1
    inspected_by = "Administrator"
} | ConvertTo-Json -Depth 10
$qiResp = Invoke-RestMethod -Uri "http://localhost:3000/api/resource/Quality Inspection" -Method POST -Headers $headers -Body $qiBody
$qiId = $qiResp.name
Write-Host "QI Creada: $qiId"

# Submit QI
Write-Host "SUBMIT QI"
Invoke-RestMethod -Uri "http://localhost:3000/api/resource/Quality Inspection/$qiId" -Method PUT -Headers $headers -Body $submitBody | Out-Null
Write-Host "QI Submitida (Aprobada)"

# 6. Finalizar PR (Submit)
Write-Host "6. SUBMIT PR"
Invoke-RestMethod -Uri "http://localhost:3000/api/resource/Purchase Receipt/$prId" -Method PUT -Headers $headers -Body $submitBody | Out-Null
Write-Host "PR Submitida (Inventario actualizado exitosamente)"

Write-Host "--- PRUEBA COMPLETADA CON ÉXITO ---"
