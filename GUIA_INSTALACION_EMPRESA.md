# Guía de Instalación en el PC / Servidor de Mani's Castle

Esta guía explica paso a paso cómo instalar y dejar operando **Mani's Castle ERP** en el computador o servidor de la empresa.

---

## 1. Requisitos previos en el PC de la empresa
1. **Docker Desktop** (instalado y encendido).
2. **Git para Windows** (para clonar y actualizar el repositorio).
3. **Al menos 8 GB de RAM** (recomendado 16 GB) y 20 GB libres en disco.

---

## 2. Descargar el proyecto y configurar credenciales
Abre PowerShell en la carpeta donde vivirá el ERP (recomendado fuera de OneDrive en el servidor de la empresa, por ejemplo `C:\maniscastle-erp`):

```powershell
git clone https://github.com/djrodriguez1008-collab/maniscastle-erp.git C:\maniscastle-erp
cd C:\maniscastle-erp
copy .env.example .env
```

Abre `.env` y ajusta las contraseñas de producción (especialmente `JWT_SECRET`, `POSTGRES_PASSWORD`, `MARIADB_ROOT_PASSWORD`, `ERPNEXT_ADMIN_PASSWORD`).

---

## 3. Levantar los 6 servicios del ERP
```powershell
docker compose up -d --build
```

Verifica que los 6 contenedores estén activos (`Up` / `healthy`):
```powershell
docker compose ps
```

Accesos locales en ese PC:
- **ERP (Frontend):** `http://localhost:3001`
- **BFF API (NestJS):** `http://localhost:3000/health`
- **ERPNext interno:** `http://localhost:8000`

---

## 4. Restaurar un respaldo previo (opcional)
Si deseas traer los datos exactos de otro PC, copia los archivos `.sql` y `.sql.gz` de la carpeta `backups/` al PC de la empresa y ejecuta:

**Restaurar PostgreSQL (`erp_bff` — roles, menús RBAC y auditoría):**
```powershell
Get-Content .\backups\postgres_erp_bff_FECHA.sql | docker exec -i erp-postgres psql -U erp_bff -d erp_bff
```

**Restaurar ERPNext (productos, lotes, proveedores, recetas, órdenes y facturas):**
```powershell
docker cp .\backups\erpnext_db_FECHA.sql.gz erpnext-app:/tmp/restore.sql.gz
docker exec erpnext-app bench --site erp.frutossecos.local restore --force /tmp/restore.sql.gz
docker exec erpnext-app bench --site erp.frutossecos.local migrate
```

---

## 5. Activar el respaldo automático diario en el PC de la empresa
Ejecuta **una sola vez** este comando para programar el respaldo automático todos los días a las **8:00 PM** en la carpeta `backups\` del PC de la empresa:

```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\activar-respaldo-diario.ps1
```

Para hacer un respaldo manual en cualquier momento:
```powershell
powershell -ExecutionPolicy Bypass -File .\scripts\respaldar-erp.ps1
```

> **Tip de seguridad:** Si la empresa usa OneDrive, Google Drive o un disco externo, copia periódicamente la carpeta `backups\` para tener respaldo fuera del PC.

---

## 6. Conectar celulares y tablets en el Wi-Fi de la empresa (sin internet)
1. Consulta la IP local del PC de la empresa en PowerShell:
   ```powershell
   ipconfig
   ```
   *(Busca **Dirección IPv4** en Wi-Fi o Ethernet, por ejemplo `192.168.1.50`.)*
2. En **Firewall de Windows Defender (Red Privada)**, permite entrada TCP en los puertos **`3000`** y **`3001`**.
3. Desde cualquier celular o tablet conectado al **mismo Wi-Fi**, abre:
   - `http://<IP_DEL_PC>:3001`
   - El frontend detecta automáticamente el servidor BFF en `http://<IP_DEL_PC>:3000`.
4. En el celular (Chrome/Safari), toca **"Agregar a pantalla de inicio"** para usarlo a pantalla completa como app (PWA).

---

## 7. Checklist rápido antes del Día 1 en producción
- [ ] Cambiar contraseña de `Administrator` desde **Usuarios**.
- [ ] Actualizar nombres y contraseñas reales de los roles (`COMPRAS`, `PRODUCCION`, `INVENTARIO`, `VENTAS`, `CALIDAD`).
- [ ] Limpiar documentos borrador de prueba y cargar inventario inicial real.
- [ ] Probar impresión física de 1 etiqueta QR, 1 Orden de Compra y 1 Ticket POS.
- [ ] *(Solo al salir a internet o usar cámara QR desde celular)* Activar **HTTPS** (Cloudflare Tunnel o Nginx + SSL) y correo SMTP.
