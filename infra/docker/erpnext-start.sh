#!/bin/bash
# Arranque de ERPNext: restaura el sitio desde /seed si existe; si no, instala uno nuevo.
set -e
cd /home/frappe/frappe-bench

SITE="${SITE_NAME:-erp.frutossecos.local}"
SITE_DIR="sites/$SITE"
MYSQL_CMD="mysql -h erp-mariadb -u root -p${MYSQL_ROOT_PASSWORD}"

echo "{\"default_site\": \"$SITE\", \"redis_cache\": \"redis://erp-redis:6379/0\", \"redis_queue\": \"redis://erp-redis:6379/1\", \"redis_socketio\": \"redis://erp-redis:6379/2\"}" > sites/common_site_config.json
echo "$SITE" > sites/currentsite.txt

if [ ! -f "$SITE_DIR/site_config.json" ]; then
  TABLES=$($MYSQL_CMD -N -e "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='erpnext';")
  if [ -f /seed/site_config.json ] && [ "$TABLES" -gt 0 ]; then
    echo ">>> RESTAURANDO SITIO DESDE /seed (base ya cargada: $TABLES tablas)"
    mkdir -p "$SITE_DIR/public/files" "$SITE_DIR/private/files" "$SITE_DIR/private/backups" "$SITE_DIR/locks" "$SITE_DIR/logs"
    DB_PASS="${DB_PASSWORD}" python3 - <<'PY'
import json, os
cfg = json.load(open('/seed/site_config.json'))
cfg['db_host'] = 'erp-mariadb'
cfg['db_port'] = 3306
cfg['db_name'] = 'erpnext'
cfg['db_password'] = os.environ['DB_PASS']
json.dump(cfg, open('sites/%s/site_config.json' % os.environ.get('SITE_NAME', 'erp.frutossecos.local'), 'w'), indent=1)
PY
  elif [ "$TABLES" -gt 0 ]; then
    echo ">>> ERROR: la base 'erpnext' tiene datos pero no hay site_config.json ni /seed."
    echo ">>> No se borra nada. Restaura sites o revisa el volumen erpnext_sites."
    exit 1
  else
    echo ">>> INSTALANDO SITIO NUEVO DESDE CERO..."
    $MYSQL_CMD -e 'DROP DATABASE IF EXISTS erpnext;'
    bench new-site "$SITE" --db-host erp-mariadb --db-port 3306 --db-name erpnext \
      --db-root-username root --db-root-password "${MYSQL_ROOT_PASSWORD}" --admin-password "${ADMIN_PASSWORD}"
    bench --site "$SITE" install-app erpnext
    bench --site "$SITE" enable-scheduler
    bench --site "$SITE" set-config developer_mode 1
    bench --site "$SITE" set-config allow_signup 0
    bench --site "$SITE" set-config ignore_host_header 1
    bench --site "$SITE" set-config ignore_csrf 1
  fi
else
  echo ">>> SITIO YA EXISTE, INICIANDO SERVIDOR..."
fi

exec bench --site "$SITE" serve --port 8000
