# Script Completo de Pruebas Funcionales - Proceso 3
# Todos los endpoints definidos en proceso3.md

$baseUrl = "http://localhost:8000"
$global:results = @()
$global:testCounter = 0

# Login primero
Write-Host "=== AUTENTICANDO EN ERPNext ===" -ForegroundColor Yellow
$loginResponse = Invoke-RestMethod -Uri "$baseUrl/api/method/login" -Method POST -Body @{usr="administrator"; pwd="admin"} -SessionVariable erpSession
Write-Host "Login: $($loginResponse.message)" -ForegroundColor Green

# Funcion para ejecutar test
function Run-Test {
    param(
        [string]$Method,
        [string]$Endpoint,
        [string]$Description,
        [hashtable]$Body = $null,
        [int]$ExpectedCode = 200
    )
    
    $global:testCounter++
    $TestNumber = $global:testCounter
    
    Write-Host "`n[TEST $TestNumber] $Method $Endpoint" -ForegroundColor Cyan
    Write-Host "  Descripcion: $Description" -ForegroundColor Gray
    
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
        $httpCode = $ExpectedCode
        Write-Host "  HTTP Code: $httpCode" -ForegroundColor Green
        Write-Host "  Resultado: $status" -ForegroundColor Green
    }
    catch {
        $status = "❌ FALLIDO"
        $errorMsg = $_.Exception.Message
        if ($_.Exception.Response) {
            $httpCode = [int]$_.Exception.Response.StatusCode
        } else {
            $httpCode = 0
        }
        Write-Host "  HTTP Code: $httpCode" -ForegroundColor Red
        Write-Host "  Resultado: $status" -ForegroundColor Red
        Write-Host "  Error: $errorMsg" -ForegroundColor Red
    }
    
    $global:results += [PSCustomObject]@{
        TestNumber = $TestNumber
        Method = $Method
        Endpoint = $Endpoint
        Description = $Description
        Status = $status
        HTTPCode = $httpCode
        Error = $errorMsg
    }
    
    Start-Sleep -Milliseconds 300
}

Write-Host "`n========================================" -ForegroundColor Yellow
Write-Host "  PRUEBAS ENDPOINTS - PROCESO 3" -ForegroundColor Yellow
Write-Host "  Alistamiento y Distribucion" -ForegroundColor Yellow
Write-Host "========================================" -ForegroundColor Yellow

# ========== ETAPA 0: PRODUCTO TERMINADO EN BODEGA ==========
Write-Host "`n--- ETAPA 0: Producto Terminado en Bodega ---" -ForegroundColor Magenta

# TEST 1: GET Batch
Run-Test -Method "GET" -Endpoint "/api/resource/Batch?limit=1" -Description "E0: Consultar batches disponibles (Producto Terminado en Bodega)"

# ========== ETAPA 1: CONTROL ALISTAMIENTO ==========
Write-Host "`n--- ETAPA 1: Control Alistamiento ---" -ForegroundColor Magenta

# TEST 2: PUT Item (configurar)
Run-Test -Method "PUT" -Endpoint "/api/resource/Item/ARA-002" -Description "E1.1: Configurar Item (standard_rate, has_batch_no)" -Body @{
    standard_rate = 5000
    has_batch_no = 0
}

# TEST 3: POST Stock Entry (Material Receipt)
Run-Test -Method "POST" -Endpoint "/api/resource/Stock%20Entry" -Description "E1.2: Crear Stock Entry Material Receipt" -Body @{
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

# TEST 4: GET Stock Entry list
Run-Test -Method "GET" -Endpoint "/api/resource/Stock%20Entry?filters=[[\"purpose\",\"=\",\"Material Receipt\"]]&limit=1" -Description "E1.2b: Listar Stock Entries tipo Material Receipt"

# TEST 5: POST Delivery Note
Run-Test -Method "POST" -Endpoint "/api/resource/Delivery%20Note" -Description "E1.4: Crear Delivery Note para Cliente M01" -Body @{
    customer = "M01 - Marina Rodriguez"
    posting_date = "2026-04-10"
    items = @(@{
        item_code = "ARA-002"
        qty = 1
    })
}

# TEST 6: POST Packing Slip
Run-Test -Method "POST" -Endpoint "/api/resource/Packing%20Slip" -Description "E1.5: Crear Packing Slip (Control Alistamiento)" -Body @{
    delivery_note = "MAT-DN-2026-00001"
    from_case_no = 1
    posting_date = "2026-04-10"
    items = @(@{
        item_code = "ARA-002"
        qty = 1
    })
}

# ========== ETAPA 2: REVISION Y FIRMAS ==========
Write-Host "`n--- ETAPA 2: Revision y Firmas ---" -ForegroundColor Magenta

# TEST 7: PUT Packing Slip (alistador_name)
Run-Test -Method "PUT" -Endpoint "/api/resource/Packing%20Slip/MAT-PAC-2026-00001" -Description "E2.1: Actualizar Packing Slip con alistador_name" -Body @{
    alistador_name = "usuario_alistador"
}

# TEST 8: PUT Packing Slip (revisor_name)
Run-Test -Method "PUT" -Endpoint "/api/resource/Packing%20Slip/MAT-PAC-2026-00001" -Description "E2.2: Actualizar Packing Slip con revisor_name" -Body @{
    revisor_name = "usuario_revisor"
}

# TEST 9: PUT Packing Slip (alistador_signature)
Run-Test -Method "PUT" -Endpoint "/api/resource/Packing%20Slip/MAT-PAC-2026-00001" -Description "E2.3: Actualizar Packing Slip con alistador_signature" -Body @{
    alistador_signature = "/files/firma_alistador.png"
}

# TEST 10: PUT Packing Slip (revisor_signature)
Run-Test -Method "PUT" -Endpoint "/api/resource/Packing%20Slip/MAT-PAC-2026-00001" -Description "E2.4: Actualizar Packing Slip con revisor_signature" -Body @{
    revisor_signature = "/files/firma_revisor.png"
}

# TEST 11: PUT Packing Slip (submit - docstatus=1)
Run-Test -Method "PUT" -Endpoint "/api/resource/Packing%20Slip/MAT-PAC-2026-00001" -Description "E2.6: Submit Packing Slip (Aprobar Revisión)" -Body @{
    docstatus = 1
}

# ========== ETAPA 3: SALIDA/DESPACHO ==========
Write-Host "`n--- ETAPA 3: Salida/Despacho ---" -ForegroundColor Magenta

# TEST 12: POST Stock Entry (Material Transfer)
Run-Test -Method "POST" -Endpoint "/api/resource/Stock%20Entry" -Description "E3.1: Crear Stock Entry Material Transfer (Salida/Despacho)" -Body @{
    stock_entry_type = "Material Transfer"
    purpose = "Material Transfer"
    posting_date = "2026-04-10"
    company = "manis castle"
    module_name = "M01"
    items = @(@{
        item_code = "ARA-002"
        qty = 1
        s_warehouse = "Bodega PT Principal - MC"
        t_warehouse = "Sucursales - MC"
        valuation_rate = 5000
    })
}

# TEST 13: PUT Stock Entry (submit transfer)
Run-Test -Method "PUT" -Endpoint "/api/resource/Stock%20Entry/MAT-STE-2026-00017" -Description "E3.4: Submit Stock Entry (Confirmar Salida/Despacho)" -Body @{
    docstatus = 1
}

# ========== ETAPA 4: RECEPCION EN MODULO ==========
Write-Host "`n--- ETAPA 4: Recepcion en Modulo ---" -ForegroundColor Magenta

# TEST 14: PUT Stock Entry (vendedor_name)
Run-Test -Method "PUT" -Endpoint "/api/resource/Stock%20Entry/MAT-STE-2026-00017" -Description "E4.1: Actualizar Stock Entry con vendedor_name" -Body @{
    vendedor_name = "usuario_vendedor"
}

# TEST 15: PUT Stock Entry (reception_verified)
Run-Test -Method "PUT" -Endpoint "/api/resource/Stock%20Entry/MAT-STE-2026-00017" -Description "E4.2: Actualizar Stock Entry con reception_verified" -Body @{
    reception_verified = 1
}

# TEST 16: PUT Stock Entry (vendedor_signature)
Run-Test -Method "PUT" -Endpoint "/api/resource/Stock%20Entry/MAT-STE-2026-00017" -Description "E4.3: Actualizar Stock Entry con vendedor_signature" -Body @{
    vendedor_signature = "/files/firma_vendedor.png"
}

# TEST 17: PUT Stock Entry (delivery_confirmed)
Run-Test -Method "PUT" -Endpoint "/api/resource/Stock%20Entry/MAT-STE-2026-00017" -Description "E4.5: Actualizar Stock Entry con delivery_confirmed" -Body @{
    delivery_confirmed = 1
    delivery_confirmed_by = "usuario_vendedor"
    delivery_confirmed_date = "2026-04-10"
}

# ========== ETAPA 5: RESULTADO ==========
Write-Host "`n--- ETAPA 5: Resultado ---" -ForegroundColor Magenta

# TEST 18: GET Stock Entry (verificacion)
Run-Test -Method "GET" -Endpoint "/api/resource/Stock%20Entry/MAT-STE-2026-00017" -Description "E5.1: Verificar Stock Entry (Stock modulo actualizado)"

# ========== RESUMEN ==========
Write-Host "`n========================================" -ForegroundColor Yellow
Write-Host "  RESUMEN DE PRUEBAS" -ForegroundColor Yellow
Write-Host "========================================" -ForegroundColor Yellow

$global:results | Format-Table TestNumber, Method, @{Label="Endpoint"; Expression={$_.Endpoint.Substring(0, [Math]::Min(40, $_.Endpoint.Length)) + "..."}}, Status, HTTPCode -AutoSize

$total = $global:results.Count
$passed = ($global:results | Where-Object { $_.Status -eq "✅ FUNCIONAL" }).Count
$failed = $total - $passed
$percent = if ($total -gt 0) { [math]::Round(($passed / $total) * 100, 1) } else { 0 }

Write-Host "`n=== ESTADISTICAS ===" -ForegroundColor Cyan
Write-Host "Total Endpoints Evaluados: $total" -ForegroundColor White
Write-Host "✅ Funcionales: $passed" -ForegroundColor Green
Write-Host "❌ Fallidos: $failed" -ForegroundColor Red
Write-Host "📊 Porcentaje de Exito: $percent%" -ForegroundColor Yellow

# Validacion de cobertura
if ($total -eq 18) {
    Write-Host "`n✅ COBERTURA 100%: Todos los 18 endpoints fueron evaluados" -ForegroundColor Green
} else {
    Write-Host "`n❌ COBERTURA INCOMPLETA: Se esperaban 18 endpoints, se evaluaron $total" -ForegroundColor Red
}

# Exportar resultados
$timestamp = Get-Date -Format "yyyyMMdd_HHmmss"
$outputFile = "c:\ERP\INFORME_PRUEBAS_PROCESO3_$timestamp.csv"
$global:results | Export-Csv -Path $outputFile -NoTypeInformation -Encoding UTF8
Write-Host "`n📄 Informe exportado a: $outputFile" -ForegroundColor Green

# Guardar tambien como markdown
$mdFile = "c:\ERP\INFORME_PRUEBAS_PROCESO3_$timestamp.md"
$mdContent = @"
# INFORME DE PRUEBAS FUNCIONALES - PROCESO 3
**Fecha:** $(Get-Date -Format "yyyy-MM-dd HH:mm:ss")  
**Sistema:** ERPNext - Modulo Alistamiento y Distribucion

## RESUMEN EJECUTIVO

| Metrica | Valor |
|---------|-------|
| Total Endpoints | $total |
| ✅ Funcionales | $passed |
| ❌ Fallidos | $failed |
| 📊 Porcentaje | $percent% |

## DETALLE DE PRUEBAS

| # | Metodo | Endpoint | Descripcion | Estado | HTTP Code |
|---|--------|----------|-------------|--------|-----------|
"@

foreach ($r in $global:results) {
    $mdContent += "| $($r.TestNumber) | $($r.Method) | $($r.Endpoint) | $($r.Description) | $($r.Status) | $($r.HTTPCode) |`n"
}

$mdContent += @"

## VALIDACION DE COBERTURA

- **Endpoins listados en proceso3.md:** 18
- **Endpoints probados:** $total
- **Cobertura:** $(if ($total -eq 18) {"100% ✅"} else {"INCOMPLETA ❌"})

## OBSERVACIONES

$(if ($failed -gt 0) {
    "### Errores Detectados:`n`n"
    $failedTests = $global:results | Where-Object { $_.Status -eq "❌ FALLIDO" }
    foreach ($f in $failedTests) {
        "- **TEST $($f.TestNumber)**: $($f.Description)`n  - Error: $($f.Error)`n`n"
    }
} else {
    "Todos los endpoints se ejecutaron correctamente."
})

---
*Informe generado automaticamente por script de pruebas*
"@

$mdContent | Out-File -FilePath $mdFile -Encoding UTF8
Write-Host "📄 Informe Markdown: $mdFile" -ForegroundColor Green
