@echo off
echo === PRUEBAS ENDPOINTS PROCESO3 ===
echo.

echo [TEST 1] GET /api/resource/Batch
curl.exe -s -b cookies_erpnext.txt "http://localhost:8000/api/resource/Batch?limit=1" -w "\nHTTP Code: %{http_code}\n" > test1_output.txt 2>&1
type test1_output.txt
echo.

echo [TEST 2] PUT /api/resource/Item/ARA-002
curl.exe -s -b cookies_erpnext.txt -X PUT "http://localhost:8000/api/resource/Item/ARA-002" -H "Content-Type: application/json" -d "{\"standard_rate\": 5000, \"has_batch_no\": 0}" -w "\nHTTP Code: %{http_code}\n" > test2_output.txt 2>&1
type test2_output.txt
echo.

echo [TEST 3] POST /api/resource/Stock Entry
curl.exe -s -b cookies_erpnext.txt -X POST "http://localhost:8000/api/resource/Stock Entry" -H "Content-Type: application/json" -d "{\"stock_entry_type\": \"Material Receipt\", \"purpose\": \"Material Receipt\", \"posting_date\": \"2026-04-10\", \"company\": \"manis castle\", \"items\": [{\"item_code\": \"ARA-002\", \"qty\": 10, \"t_warehouse\": \"Bodega PT Principal - MC\", \"valuation_rate\": 5000}]}" -w "\nHTTP Code: %{http_code}\n" > test3_output.txt 2>&1
type test3_output.txt
echo.

echo [TEST 4] POST /api/resource/Delivery Note
curl.exe -s -b cookies_erpnext.txt -X POST "http://localhost:8000/api/resource/Delivery Note" -H "Content-Type: application/json" -d "{\"customer\": \"M01 - Marina Rodriguez\", \"posting_date\": \"2026-04-10\", \"items\": [{\"item_code\": \"ARA-002\", \"qty\": 1}]}" -w "\nHTTP Code: %{http_code}\n" > test4_output.txt 2>&1
type test4_output.txt
echo.

echo [TEST 5] POST /api/resource/Packing Slip
curl.exe -s -b cookies_erpnext.txt -X POST "http://localhost:8000/api/resource/Packing Slip" -H "Content-Type: application/json" -d "{\"delivery_note\": \"MAT-DN-2026-00001\", \"from_case_no\": 1, \"posting_date\": \"2026-04-10\", \"items\": [{\"item_code\": \"ARA-002\", \"qty\": 1}]}" -w "\nHTTP Code: %{http_code}\n" > test5_output.txt 2>&1
type test5_output.txt
echo.

echo === FIN DE PRUEBAS ===
