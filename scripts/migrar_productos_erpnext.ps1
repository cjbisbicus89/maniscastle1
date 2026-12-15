# Configuracion
$ERPNEXT_URL = "http://localhost:8000"
$CSV_MP_PATH = "c:\ERP\documentation\Inventario MP .csv"
$CSV_PT_PATH = "c:\ERP\documentation\Inventario Stock.csv"

# Login a ERPNext
$session = New-Object Microsoft.PowerShell.Commands.WebRequestSession
$loginData = @{usr = 'Administrator'; pwd = 'admin'} | ConvertTo-Json
$login = Invoke-WebRequest -Uri "$ERPNEXT_URL/api/method/login" -Method POST -Body $loginData -ContentType "application/json" -WebSession $session -UseBasicParsing
Write-Host "Login: $($login.Content)"

# Funcion para limpiar precios
function Clean-Price {
    param($priceStr)
    if ([string]::IsNullOrWhiteSpace($priceStr) -or $priceStr -eq '-' -or $priceStr -eq '') {
        return 0
    }
    $cleaned = $priceStr.ToString().Trim().Replace('$', '').Replace('.', '').Replace(',', '').Replace(' ', '')
    try {
        return [double]$cleaned
    } catch {
        return 0
    }
}

# Funcion para generar slug
function Generate-Slug {
    param($text)
    $cleaned = $text -replace '[^a-zA-Z0-9\s-]', ''
    return $cleaned.ToLower().Replace(' ', '-')
}

# Mapeo de categorias PT
$CATEGORY_MAPPING = @{
    'Crl' = 'Cereales'
    'Dlc' = 'Dulces'
    'FtS' = 'Frutos Secos'
    'Gll' = 'Galletas'
    'Mn' = 'Mani'
    'Snk' = 'Snacks'
    'Trn' = 'Turrones'
}

# MIGRACION DE MATERIA PRIMA (MP)
Write-Host "`n=== MIGRACION DE MATERIA PRIMA (MP) ==="
$csvLines = Get-Content $CSV_MP_PATH
$mp_products = @()

for ($i = 2; $i -lt $csvLines.Count; $i++) {
    $line = $csvLines[$i]
    if ($line -match '^[;]*$') { continue }  # Skip empty lines
    
    $parts = $line -split ';'
    if ($parts.Count -gt 2) {
        $tipo = $parts[0].Trim()
        $producto = $parts[1].Trim()
        $valor = $parts[3].Trim()
        
        if ($producto -ne '' -and $null -ne $producto) {
            $mp_products += [PSCustomObject]@{
                Tipo = $tipo
                Producto = $producto
                Valor = $valor
            }
        }
    }
}

$df_mp = $mp_products

$mp_count = 0
foreach ($row in $df_mp) {
    try {
        $tipo = if ($row.Tipo -ne '' -and $null -ne $row.Tipo) { $row.Tipo } else { '' }
        $producto = $row.Producto
        $valor = Clean-Price $row.Valor
        
        # Estandarizar casing
        $tipo_estandarizado = if ($tipo) { $tipo.Substring(0,1).ToUpper() + $tipo.Substring(1).ToLower() } else { '' }
        
        # Generar item_code
        $slug = Generate-Slug $producto
        $item_code = "MP-$slug"
        
        # Verificar si item ya existe
        try {
            $checkResponse = Invoke-WebRequest -Uri "$ERPNEXT_URL/api/resource/Item/$item_code" -Method GET -WebSession $session -UseBasicParsing -ErrorAction SilentlyContinue
            if ($checkResponse.StatusCode -eq 200) {
                Write-Host "[SKIP] $item_code - $producto : Ya existe"
                continue
            }
        } catch {
            # Item no existe, continuar con creación
        }
        
        # Mapear tipo a description
        $description = if ($tipo_estandarizado) { "Empaque: $tipo_estandarizado" } else { $producto }
        
        # Crear Item - JSON manual para evitar problemas de encoding
        $jsonBody = "{"
        $jsonBody += "`"item_code`": `"$item_code`","
        $jsonBody += "`"item_name`": `"$($producto.Replace('"','\"'))`","
        $jsonBody += "`"item_group`": `"Materia prima`","
        $jsonBody += "`"stock_uom`": `"Nos.`","
        $jsonBody += "`"description`": `"$($description.Replace('"','\"'))`","
        $jsonBody += "`"standard_rate`": $valor,"
        $jsonBody += "`"is_stock_item`": 1,"
        $jsonBody += "`"include_item_in_manufacturing`": 1,"
        $jsonBody += "`"is_purchase_item`": 1,"
        $jsonBody += "`"is_sales_item`": 0"
        $jsonBody += "}"
        
        $utf8Body = [System.Text.Encoding]::UTF8.GetBytes($jsonBody)
        $response = Invoke-WebRequest -Uri "$ERPNEXT_URL/api/resource/Item" -Method POST -Body $utf8Body -ContentType "application/json; charset=utf-8" -WebSession $session -UseBasicParsing -ErrorAction SilentlyContinue -ErrorVariable err
        
        if ($err) {
            $errorMsg = $err.ToString()
            if ($errorMsg -match "DuplicateEntryError" -or $errorMsg -match "Duplicate entry") {
                Write-Host "[SKIP] $item_code - $producto : Ya existe"
            } else {
                Write-Host "[ERROR] $item_code - $producto : $errorMsg"
            }
        } elseif ($response.StatusCode -eq 200) {
            Write-Host "[OK] MP $($mp_count + 1): $item_code - $producto"
            $mp_count++
        } else {
            $content = $response.Content
            if ($content -match "DuplicateEntryError" -or $content -match "ya existe") {
                Write-Host "[SKIP] $item_code - $producto : Ya existe"
            } else {
                Write-Host "[ERROR] $item_code - $producto : $content"
            }
        }
    } catch {
        Write-Host "[ERROR] $item_code - $producto : $_"
    }
}

Write-Host "`nTotal MP migrados: $mp_count/36"

# MIGRACION DE PRODUCTOS TERMINADOS (PT)
Write-Host "`n=== MIGRACION DE PRODUCTOS TERMINADOS (PT) ==="
$csvLinesPT = Get-Content $CSV_PT_PATH
$pt_products = @()

for ($i = 2; $i -lt $csvLinesPT.Count; $i++) {
    $line = $csvLinesPT[$i]
    if ($line -match '^[;]*$') { continue }  # Skip empty lines
    
    $parts = $line -split ';'
    if ($parts.Count -gt 2) {
        $codigo = $parts[0].Trim()
        $item = $parts[1].Trim()
        $producto = $parts[2].Trim()
        $valor = $parts[4].Trim()
        
        if ($producto -ne '' -and $null -ne $producto) {
            $pt_products += [PSCustomObject]@{
                Codigo = $codigo
                Item = $item
                Producto = $producto
                Valor = $valor
            }
        }
    }
}

$df_pt = $pt_products

# Crear Item Groups para PT
$itemGroupsNeeded = $CATEGORY_MAPPING.Values | Get-Unique
foreach ($group in $itemGroupsNeeded) {
    try {
        $groupData = @{
            doctype = "Item Group"
            item_group_name = $group
            is_group = 0
        } | ConvertTo-Json
        
        $response = Invoke-WebRequest -Uri "$ERPNEXT_URL/api/resource/Item Group" -Method POST -Body $groupData -ContentType "application/json" -WebSession $session -UseBasicParsing
        if ($response.StatusCode -eq 200) {
            Write-Host "[OK] Item Group creado: $group"
        }
    } catch {
        Write-Host "[WARN] Item Group $group ya existe o error"
    }
}

$pt_count = 0
foreach ($row in $df_pt) {
    try {
        $codigo = $row.Codigo.Replace('.', '')
        $item_prefix = $row.Item
        $producto = $row.Producto
        $valor = Clean-Price $row.Valor
        
        # Mapear categoria
        $categoria = if ($CATEGORY_MAPPING.ContainsKey($item_prefix)) { $CATEGORY_MAPPING[$item_prefix] } else { 'Productos' }
        
        # Crear item_code
        $item_code = "$item_prefix-$codigo"
        
        # Verificar si item ya existe
        try {
            $checkResponse = Invoke-WebRequest -Uri "$ERPNEXT_URL/api/resource/Item/$item_code" -Method GET -WebSession $session -UseBasicParsing -ErrorAction SilentlyContinue
            if ($checkResponse.StatusCode -eq 200) {
                Write-Host "[SKIP] $item_code - $producto : Ya existe"
                continue
            }
        } catch {
            # Item no existe, continuar con creación
        }
        
        # Crear Item - JSON manual para evitar problemas de encoding
        $jsonBody = "{"
        $jsonBody += "`"item_code`": `"$item_code`","
        $jsonBody += "`"item_name`": `"$($producto.Replace('"','\"'))`","
        $jsonBody += "`"item_group`": `"$categoria`","
        $jsonBody += "`"stock_uom`": `"Nos.`","
        $jsonBody += "`"standard_rate`": $valor,"
        $jsonBody += "`"is_stock_item`": 1,"
        $jsonBody += "`"include_item_in_manufacturing`": 0,"
        $jsonBody += "`"is_purchase_item`": 0,"
        $jsonBody += "`"is_sales_item`": 1"
        $jsonBody += "}"
        
        $utf8Body = [System.Text.Encoding]::UTF8.GetBytes($jsonBody)
        $response = Invoke-WebRequest -Uri "$ERPNEXT_URL/api/resource/Item" -Method POST -Body $utf8Body -ContentType "application/json; charset=utf-8" -WebSession $session -UseBasicParsing -ErrorAction SilentlyContinue -ErrorVariable err
        
        if ($err) {
            $errorMsg = $err.ToString()
            if ($errorMsg -match "DuplicateEntryError" -or $errorMsg -match "Duplicate entry") {
                Write-Host "[SKIP] $item_code - $producto : Ya existe"
            } else {
                Write-Host "[ERROR] $item_code - $producto : $errorMsg"
            }
        } elseif ($response.StatusCode -eq 200) {
            Write-Host "[OK] PT $($pt_count + 1): $item_code - $producto"
            $pt_count++
        } else {
            $content = $response.Content
            if ($content -match "DuplicateEntryError" -or $content -match "ya existe") {
                Write-Host "[SKIP] $item_code - $producto : Ya existe"
            } else {
                Write-Host "[ERROR] $item_code - $producto : $content"
            }
        }
    } catch {
        Write-Host "[ERROR] $item_code - $producto : $_"
    }
}

Write-Host "`nTotal PT migrados: $pt_count/87"

Write-Host "`n=== RESUMEN ==="
Write-Host "MP migrados: $mp_count/36"
Write-Host "PT migrados: $pt_count/87"
$total = $mp_count + $pt_count
Write-Host "Total migrados: $total/123"
