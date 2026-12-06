# SRE FINAL SOLUTION - Idempotent ERPNext Recovery

# Step 1: Check what's actually running on port 8000
docker exec erpnext-app bash -c "cd /home/frappe/frappe-bench && bench doctor"

# Step 2: Force restart with different port
docker exec erpnext-app bash -c "cd /home/frappe/frappe-bench && bench serve --port 8002" &

# Step 3: Update docker-compose to map 8002 instead of 8000
# Step 4: Test login on new port
# Step 5: Update BFF to point to new port

echo "🎯 Use port 8002 instead of 8000 to avoid conflicts"
