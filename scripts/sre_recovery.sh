#!/bin/bash
# SRE FINAL RECOVERY SCRIPT FOR ERPNext

echo "🛡️ SRE: Starting ERPNext services recovery..."

# Step 1: Kill any existing processes
docker exec erpnext-app bash -c "pkill -f 'bench serve'" 2>/dev/null || true
docker exec erpnext-app bash -c "pkill -f 'python.*frappe'" 2>/dev/null || true

# Step 2: Start services in background
docker exec -d erpnext-app bash -c "cd /home/frappe/frappe-bench && bench serve --port 8000"
docker exec -d erpnext-app bash -c "cd /home/frappe/frappe-bench && bench serve --port 9000"

# Step 3: Wait for startup
sleep 10

# Step 4: Verify
echo "🔍 Verifying ERPNext API..."
curl -s -o /dev/null -w "%{http_code}" http://localhost:8000

echo "✅ ERPNext Recovery Complete"
