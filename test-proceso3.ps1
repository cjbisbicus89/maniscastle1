# Script para probar todos los endpoints de proceso3
# Doctypes: Batch, Item, Stock Entry, Delivery Note, Packing Slip
# 7 endpoints por doctype: list, get, create, update, submit, cancel, delete

# Login y obtener token
$response = Invoke-WebRequest -Uri "http://localhost:3000/auth/login" -Method POST -ContentType "application/json" -Body '{"email":"Administrator","password":"admin"}' -UseBasicParsing
$json = $response.Content | ConvertFrom-Json
$token = $json.data.accessToken

$headers = @{
    "Authorization" = "Bearer $token"
}

# Reporte de resultados
$report = @()

# Función para probar endpoint
function Test-Endpoint {
    param(
        [string]$Method,
        [string]$Uri,
        [string]$Body = $null
    )
    
    try {
        if ($Body) {
            $response = Invoke-WebRequest -Uri $Uri -Method $Method -Headers $headers -ContentType "application/json" -Body $Body -UseBasicParsing
        } else {
            $response = Invoke-WebRequest -Uri $Uri -Method $Method -Headers $headers -UseBasicParsing
        }
        
        return @{
            Success = $true
            Status = $response.StatusCode
        }
    } catch {
        return @{
            Success = $false
            Status = $_.Exception.Response.StatusCode.value__
            Error = $_.Exception.Message
        }
    }
}

# Doctypes a probar
$doctypes = @("batch", "item", "stock-entry", "delivery-note", "packing-slip")

foreach ($doctype in $doctypes) {
    Write-Host "Testing doctype: $doctype" -ForegroundColor Cyan
    
    # 1. List
    $result = Test-Endpoint -Method "GET" -Uri "http://localhost:3000/api/resource/$doctype"
    $report += [PSCustomObject]@{
        Doctype = $doctype
        Endpoint = "GET /api/resource/$doctype"
        Success = $result.Success
        Status = $result.Status
    }
    Write-Host "  GET /api/resource/$doctype - $($result.Status)" -ForegroundColor $(if ($result.Success) { "Green" } else { "Red" })
    
    # 2. Get (requiere un ID existente, usamos el primero de la lista)
    if ($result.Success) {
        try {
            $listResponse = Invoke-WebRequest -Uri "http://localhost:3000/api/resource/$doctype" -Method GET -Headers $headers -UseBasicParsing
            $listJson = $listResponse.Content | ConvertFrom-Json
            if ($listJson.data -and $listJson.data.Count -gt 0) {
                $id = $listJson.data[0].name
                $result = Test-Endpoint -Method "GET" -Uri "http://localhost:3000/api/resource/$doctype/$id"
                $report += [PSCustomObject]@{
                    Doctype = $doctype
                    Endpoint = "GET /api/resource/$doctype/$id"
                    Success = $result.Success
                    Status = $result.Status
                }
                Write-Host "  GET /api/resource/$doctype/$id - $($result.Status)" -ForegroundColor $(if ($result.Success) { "Green" } else { "Red" })
            }
        } catch {
            Write-Host "  GET /api/resource/$doctype/:id - Skipped (no data)" -ForegroundColor Yellow
        }
    }
    
    # 3. Create (solo para probar que el endpoint existe, no crear datos reales)
    # Skip create para no contaminar la base de datos
    
    # 4. Update (requiere un ID existente)
    if ($result.Success) {
        try {
            $listResponse = Invoke-WebRequest -Uri "http://localhost:3000/api/resource/$doctype" -Method GET -Headers $headers -UseBasicParsing
            $listJson = $listResponse.Content | ConvertFrom-Json
            if ($listJson.data -and $listJson.data.Count -gt 0) {
                $id = $listJson.data[0].name
                $result = Test-Endpoint -Method "PUT" -Uri "http://localhost:3000/api/resource/$doctype/$id" -Body '{"docstatus":0}'
                $report += [PSCustomObject]@{
                    Doctype = $doctype
                    Endpoint = "PUT /api/resource/$doctype/$id"
                    Success = $result.Success
                    Status = $result.Status
                }
                Write-Host "  PUT /api/resource/$doctype/$id - $($result.Status)" -ForegroundColor $(if ($result.Success) { "Green" } else { "Red" })
            }
        } catch {
            Write-Host "  PUT /api/resource/$doctype/:id - Skipped (no data)" -ForegroundColor Yellow
        }
    }
    
    # 5. Submit (requiere un ID existente)
    if ($result.Success) {
        try {
            $listResponse = Invoke-WebRequest -Uri "http://localhost:3000/api/resource/$doctype" -Method GET -Headers $headers -UseBasicParsing
            $listJson = $listResponse.Content | ConvertFrom-Json
            if ($listJson.data -and $listJson.data.Count -gt 0) {
                $id = $listJson.data[0].name
                $result = Test-Endpoint -Method "PUT" -Uri "http://localhost:3000/api/resource/$doctype/$id/submit"
                $report += [PSCustomObject]@{
                    Doctype = $doctype
                    Endpoint = "PUT /api/resource/$doctype/$id/submit"
                    Success = $result.Success
                    Status = $result.Status
                }
                Write-Host "  PUT /api/resource/$doctype/$id/submit - $($result.Status)" -ForegroundColor $(if ($result.Success) { "Green" } else { "Red" })
            }
        } catch {
            Write-Host "  PUT /api/resource/$doctype/:id/submit - Skipped (no data)" -ForegroundColor Yellow
        }
    }
    
    # 6. Cancel (requiere un ID existente)
    if ($result.Success) {
        try {
            $listResponse = Invoke-WebRequest -Uri "http://localhost:3000/api/resource/$doctype" -Method GET -Headers $headers -UseBasicParsing
            $listJson = $listResponse.Content | ConvertFrom-Json
            if ($listJson.data -and $listJson.data.Count -gt 0) {
                $id = $listJson.data[0].name
                $result = Test-Endpoint -Method "PUT" -Uri "http://localhost:3000/api/resource/$doctype/$id/cancel"
                $report += [PSCustomObject]@{
                    Doctype = $doctype
                    Endpoint = "PUT /api/resource/$doctype/$id/cancel"
                    Success = $result.Success
                    Status = $result.Status
                }
                Write-Host "  PUT /api/resource/$doctype/$id/cancel - $($result.Status)" -ForegroundColor $(if ($result.Success) { "Green" } else { "Red" })
            }
        } catch {
            Write-Host "  PUT /api/resource/$doctype/:id/cancel - Skipped (no data)" -ForegroundColor Yellow
        }
    }
    
    # 7. Delete (requiere un ID existente)
    # Skip delete para no eliminar datos reales
    
    Write-Host ""
}

# Generar reporte
Write-Host "========================================" -ForegroundColor Cyan
Write-Host "REPORTE FINAL" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan

$total = $report.Count
$successful = ($report | Where-Object { $_.Success }).Count
$failed = ($report | Where-Object { -not $_.Success }).Count
$skipped = ($report | Where-Object { $_.Status -eq "Skipped" }).Count

Write-Host "Total endpoints probados: $total" -ForegroundColor White
Write-Host "Exitosos: $successful" -ForegroundColor Green
Write-Host "Fallidos: $failed" -ForegroundColor Red
Write-Host "Omitidos: $skipped" -ForegroundColor Yellow

Write-Host ""
Write-Host "Detalle de fallas:" -ForegroundColor Red
$report | Where-Object { -not $_.Success -and $_.Status -ne "Skipped" } | ForEach-Object {
    Write-Host "  $($_.Doctype) - $($_.Endpoint) - Status: $($_.Status) - Error: $($_.Error)" -ForegroundColor Red
}

$report | Format-Table -AutoSize
