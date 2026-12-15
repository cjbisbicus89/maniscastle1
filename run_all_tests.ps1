# Script de Pruebas Funcionales - Proceso 3
# Ejecuta todos los endpoints definidos en proceso3.md

$baseUrl = "http://localhost:8000"
$results = @()

# Login primero
Write-Host "=== AUTENTICANDO EN ERPNext ===" -ForegroundColor Yellow
$loginResponse = Invoke-RestMethod -Uri "$baseUrl/api/method/login" -Method POST -Body @{usr="administrator"; pwd="admin"} -SessionVariable erpSession
Write-Host "Login: $($loginResponse.message)" -ForegroundColor Green

# Funcion para ejecutar test
function Run-Test {
    param(
        [int]$TestNumber,
        [string]$Method,
        [string]$Endpoint,
        [string]$Description,
        [hashtable]$Body = $null
    )
    
    Write-Host "`n[TEST $TestNumber] $Method $Endpoint" -ForegroundColor Cyan
    Write-Host "Descripcion: $Description" -ForegroundColor Gray
    
    try {
        $uri = "$baseUrl$Endpoint"
        $headers = @{ "Content-Type" = "application/json" }
        
        if ($Body) {
            $jsonBody = $Body | ConvertTo-Json -Depth 10
            $response = Invoke-RestMethod -Uri $uri -Method $Method -Headers $headers -Body $jsonBody -WebSession $erpSession -ErrorAction Stop
        } else {
            $response = Invoke-RestMethod -Uri $uri -Method $Method -WebSession $erpSession -ErrorAction Stop
        }
        
        $status = "✅ FUNCIONAL"
        $errorMsg = ""
        Write-Host "Resultado: $status" -ForegroundColor Green
    }
    catch {
        $status = "❌ FALLIDO"
        $errorMsg = $_.Exception.Message
        Write-Host "Resultado: $status" -ForegroundColor Red
        Write-Host "Error: $errorMsg" -ForegroundColor Red
    }
    
    $results += [PSCustomObject]@{
        TestNumber = $TestNumber
        Method = $Method
        Endpoint = $Endpoint
        Description = $Description
        Status = $status
        Error = $errorMsg
    }
    
    Start-Sleep -Milliseconds 500
}

# TEST 1: GET Batch
Run-Test -TestNumber 1 -Method "GET" -Endpoint "/api/resource/Batch?limit=1" -Description "Consultar batches disponibles"

# TEST 2: PUT Item
Run-Test -TestNumber 2 -Method "PUT" -Endpoint "/api/resource/Item/ARA-002" -Description "Configurar item (standard_rate, has_batch_no)" -Body @{
    standard_rate = 5000
    has_batch_no = 0
}

# TEST 3: POST Stock Entry (Material Receipt)
Run-Test -TestNumber 3 -Method "POST" -Endpoint "/api/resource/Stock%20Entry" -Description "Crear Material Receipt" -Body @{
    stock_entry_type = "Material Receipt"
    purpose = "Material Receipt"
    posting_date = "2026-04-10"
    company = "manis castle"
    items = @(@{
        item_code = "ARA-002"
        qty = 10
        t_warehouse = "Bodega PT Principal - MC"
        valuation_rate = 5000
    })
}

# TEST 4: POST Delivery Note
Run-Test -TestNumber 4 -Method "POST" -Endpoint "/api/resource/Delivery%20Note" -Description "Crear Delivery Note para cliente" -Body @{
    customer = "M01 - Marina Rodriguez"
    posting_date = "2026-04-10"
    items = @(@{
        item_code = "ARA-002"
        qty = 1
    })
}

# TEST 5: POST Packing Slip
Run-Test -TestNumber 5 -Method "POST" -Endpoint "/api/resource/Packing%20Slip" -Description "Crear Packing Slip (Control Alistamiento)" -Body @{
    delivery_note = "MAT-DN-2026-00001"
    from_case_no = 1
    posting_date = "2026-04-10"
    items = @(@{
        item_code = "ARA-002"
        qty = 1
    })
}

# Resumen
Write-Host "`n=== RESUMEN DE PRUEBAS ===" -ForegroundColor Yellow
$results | Format-Table -AutoSize

$total = $results.Count
$passed = ($results | Where-Object { $_.Status -eq "✅ FUNCIONAL" }).Count
$failed = $total - $passed

Write-Host "`nTotal: $total | ✅ Funcionales: $passed | ❌ Fallidos: $failed" -ForegroundColor Cyan

# Exportar resultados
$results | Export-Csv -Path "c:\ERP\test_results_proceso3.csv" -NoTypeInformation
Write-Host "`nResultados exportados a: c:\ERP\test_results_proceso3.csv" -ForegroundColor Green
