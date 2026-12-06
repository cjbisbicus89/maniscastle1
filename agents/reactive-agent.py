#!/usr/bin/env python3
"""
🔌 Reactive Agent → Event Listener (Agente 12)
Misión: Escucha NATS y ejecuta automatizaciones desacopladas
Responsabilidad crítica: Acciones autónomas sin romper módulos
"""

import os
import json
import asyncio
import logging
from typing import Dict, List, Any, Optional, Callable, Union
from dataclasses import dataclass, asdict
from datetime import datetime, timedelta
from pathlib import Path
import subprocess
import requests
from concurrent.futures import ThreadPoolExecutor
import schedule
import time

try:
    import nats
    from nats.js.api import StreamConfig, ConsumerConfig
    NATS_AVAILABLE = True
except ImportError:
    NATS_AVAILABLE = False
    print("NATS not available. Install with: pip install nats")

@dataclass
class Event:
    """Evento del sistema"""
    id: str
    type: str
    source: str
    timestamp: datetime
    data: Dict[str, Any]
    correlation_id: Optional[str] = None
    reply_to: Optional[str] = None

@dataclass
class EventHandler:
    """Manejador de eventos"""
    name: str
    event_type: str
    handler_func: Callable
    enabled: bool = True
    retry_count: int = 3
    timeout_seconds: int = 30

@dataclass
class AutomationAction:
    """Acción de automatización"""
    id: str
    name: str
    trigger_event: str
    action_type: str  # webhook, script, notification, api_call
    config: Dict[str, Any]
    enabled: bool = True
    last_executed: Optional[datetime] = None

class ReactiveAgent:
    """Agente reactivo que escucha eventos y ejecuta automatizaciones"""
    
    def __init__(self, project_root: str = "c:/ERP"):
        self.project_root = Path(project_root)
        self.nc = None  # NATS connection
        self.js = None  # JetStream context
        self.is_running = False
        self.event_handlers: Dict[str, List[EventHandler]] = {}
        self.automations: List[AutomationAction] = []
        self.executor = ThreadPoolExecutor(max_workers=10)
        
        # Configuración de NATS
        self.nats_config = {
            'servers': ['nats://localhost:4222'],
            'max_reconnect_attempts': 10,
            'reconnect_time_wait': 2,
            'ping_interval': 20,
            'max_outstanding_pings': 5
        }
        
        # Streams configurados
        self.streams = {
            'erp_events': StreamConfig(
                name="erp_events",
                subjects=["erp.>"],
                retention="work_queue",
                max_age=timedelta(days=7),
                storage="file"
            ),
            'system_events': StreamConfig(
                name="system_events", 
                subjects=["system.>"],
                retention="work_queue",
                max_age=timedelta(days=30),
                storage="file"
            ),
            'user_actions': StreamConfig(
                name="user_actions",
                subjects=["user.>"],
                retention="work_queue",
                max_age=timedelta(days=90),
                storage="file"
            )
        }
        
        # Configurar logging
        logging.basicConfig(
            level=logging.INFO,
            format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
        )
        self.logger = logging.getLogger('ReactiveAgent')
        
    async def start(self) -> bool:
        """Inicia el agente reactivo"""
        
        if not NATS_AVAILABLE:
            self.logger.error("NATS no está disponible. Instale con: pip install nats")
            return False
            
        try:
            self.logger.info("🔌 Iniciando Reactive Agent...")
            
            # Conectar a NATS
            await self._connect_to_nats()
            
            # Configurar JetStream
            await self._setup_jetstream()
            
            # Registrar handlers por defecto
            self._register_default_handlers()
            
            # Cargar automatizaciones
            await self._load_automations()
            
            # Iniciar listeners
            await self._start_listeners()
            
            # Iniciar scheduler para tareas periódicas
            self._start_scheduler()
            
            self.is_running = True
            self.logger.info("✅ Reactive Agent iniciado exitosamente")
            
            return True
            
        except Exception as e:
            self.logger.error(f"❌ Error iniciando Reactive Agent: {e}")
            return False
            
    async def stop(self):
        """Detiene el agente reactivo"""
        
        self.logger.info("🛑 Deteniendo Reactive Agent...")
        
        self.is_running = False
        
        if self.nc:
            await self.nc.drain()
            await self.nc.close()
            
        self.executor.shutdown(wait=True)
        
        self.logger.info("✅ Reactive Agent detenido")
        
    async def _connect_to_nats(self):
        """Conecta a NATS"""
        
        try:
            self.nc = await nats.connect(
                servers=self.nats_config['servers'],
                max_reconnect_attempts=self.nats_config['max_reconnect_attempts'],
                reconnect_time_wait=self.nats_config['reconnect_time_wait'],
                ping_interval=self.nats_config['ping_interval'],
                max_outstanding_pings=self.nats_config['max_outstanding_pings'],
                error_cb=self._error_callback,
                reconnect_cb=self._reconnect_callback,
                closed_cb=self._closed_callback
            )
            
            self.js = self.nc.jetstream()
            self.logger.info("✅ Conectado a NATS")
            
        except Exception as e:
            self.logger.error(f"❌ Error conectando a NATS: {e}")
            raise
            
    async def _setup_jetstream(self):
        """Configura JetStream"""
        
        try:
            # Crear streams
            for stream_name, stream_config in self.streams.items():
                try:
                    await self.js.add_stream(stream_config)
                    self.logger.info(f"✅ Stream '{stream_name}' creado/verificado")
                except Exception as e:
                    if "stream name already in use" not in str(e).lower():
                        raise
                        
        except Exception as e:
            self.logger.error(f"❌ Error configurando JetStream: {e}")
            raise
            
    def _register_default_handlers(self):
        """Registra handlers por defecto"""
        
        # Handler para errores del sistema
        self.register_handler(
            EventHandler(
                name="error_handler",
                event_type="system.error",
                handler_func=self._handle_system_error,
                retry_count=5
            )
        )
        
        # Handler para cambios en ERPNext
        self.register_handler(
            EventHandler(
                name="erp_change_handler",
                event_type="erp.document.changed",
                handler_func=self._handle_erp_change
            )
        )
        
        # Handler para acciones de usuario
        self.register_handler(
            EventHandler(
                name="user_action_handler",
                event_type="user.action",
                handler_func=self._handle_user_action
            )
        )
        
        # Handler para notificaciones
        self.register_handler(
            EventHandler(
                name="notification_handler",
                event_type="notification.send",
                handler_func=self._handle_notification
            )
        )
        
        self.logger.info("✅ Handlers por defecto registrados")
        
    def register_handler(self, handler: EventHandler):
        """Registra un handler de eventos"""
        
        if handler.event_type not in self.event_handlers:
            self.event_handlers[handler.event_type] = []
            
        self.event_handlers[handler.event_type].append(handler)
        self.logger.info(f"✅ Handler registrado: {handler.name} para {handler.event_type}")
        
    async def _load_automations(self):
        """Carga automatizaciones desde configuración"""
        
        try:
            automations_file = self.project_root / "config" / "automations.json"
            
            if automations_file.exists():
                with open(automations_file, 'r') as f:
                    automations_data = json.load(f)
                    
                for auto_data in automations_data:
                    automation = AutomationAction(**auto_data)
                    self.automations.append(automation)
                    
                self.logger.info(f"✅ {len(self.automations)} automatizaciones cargadas")
            else:
                # Crear automatizaciones por defecto
                await self._create_default_automations()
                
        except Exception as e:
            self.logger.error(f"❌ Error cargando automatizaciones: {e}")
            
    async def _create_default_automations(self):
        """Crea automatizaciones por defecto"""
        
        default_automations = [
            AutomationAction(
                id="backup_automation",
                name="Backup automático de base de datos",
                trigger_event="system.backup.required",
                action_type="script",
                config={
                    "script_path": "scripts/backup_database.sh",
                    "timeout": 300,
                    "notification_on_success": True,
                    "notification_on_failure": True
                }
            ),
            AutomationAction(
                id="cleanup_automation", 
                name="Limpieza de logs temporales",
                trigger_event="system.cleanup.required",
                action_type="script",
                config={
                    "script_path": "scripts/cleanup_logs.sh",
                    "retention_days": 30
                }
            ),
            AutomationAction(
                id="notification_automation",
                name="Enviar notificación de sistema",
                trigger_event="notification.send",
                action_type="notification",
                config={
                    "channels": ["email", "slack"],
                    "template": "system_notification"
                }
            ),
            AutomationAction(
                id="sync_automation",
                name="Sincronización con ERPNext",
                trigger_event="erp.sync.required",
                action_type="api_call",
                config={
                    "url": "http://localhost:3000/api/sync",
                    "method": "POST",
                    "timeout": 60
                }
            )
        ]
        
        self.automations = default_automations
        
        # Guardar configuración
        await self._save_automations()
        
        self.logger.info(f"✅ {len(default_automations)} automatizaciones por defecto creadas")
        
    async def _save_automations(self):
        """Guarda configuración de automatizaciones"""
        
        try:
            config_dir = self.project_root / "config"
            config_dir.mkdir(exist_ok=True)
            
            automations_file = config_dir / "automations.json"
            
            with open(automations_file, 'w') as f:
                json.dump([asdict(auto) for auto in self.automations], f, indent=2, default=str)
                
        except Exception as e:
            self.logger.error(f"❌ Error guardando automatizaciones: {e}")
            
    async def _start_listeners(self):
        """Inicia listeners de eventos"""
        
        for stream_config in self.streams.values():
            for subject in stream_config.subjects:
                await self._create_consumer(subject)
                
    async def _create_consumer(self, subject: str):
        """Crea consumer para un subject"""
        
        try:
            # Extraer el patrón base del subject
            base_subject = subject.replace('.>', '')
            
            consumer_config = ConsumerConfig(
                durable_name=f"{base_subject}_consumer",
                ack_policy="explicit",
                ack_wait=30,
                max_deliver=3,
                filter_subject=subject
            )
            
            # Subscribe y procesar mensajes
            async def message_handler(msg):
                await self._process_message(msg, subject)
                
            await self.js.subscribe(
                subject=subject,
                config=consumer_config,
                cb=message_handler
            )
            
            self.logger.info(f"✅ Consumer creado para: {subject}")
            
        except Exception as e:
            self.logger.error(f"❌ Error creando consumer para {subject}: {e}")
            
    async def _process_message(self, msg, subject: str):
        """Procesa un mensaje recibido"""
        
        try:
            # Parsear evento
            event_data = json.loads(msg.data.decode())
            event = Event(
                id=event_data.get('id', f"evt_{int(time.time())}"),
                type=event_data.get('type', subject),
                source=event_data.get('source', 'unknown'),
                timestamp=datetime.fromisoformat(event_data.get('timestamp', datetime.now().isoformat())),
                data=event_data.get('data', {}),
                correlation_id=event_data.get('correlation_id'),
                reply_to=event_data.get('reply_to')
            )
            
            self.logger.info(f"📨 Evento recibido: {event.type} desde {event.source}")
            
            # Ejecutar handlers
            await self._execute_handlers(event)
            
            # Ejecutar automatizaciones
            await self._execute_automations(event)
            
            # Acknowledge message
            await msg.ack()
            
        except Exception as e:
            self.logger.error(f"❌ Error procesando mensaje: {e}")
            # No hacer ack para que se reintente
            
    async def _execute_handlers(self, event: Event):
        """Ejecuta handlers registrados para el evento"""
        
        handlers = self.event_handlers.get(event.type, [])
        
        if not handlers:
            return
            
        for handler in handlers:
            if not handler.enabled:
                continue
                
            try:
                # Ejecutar handler en thread pool
                await asyncio.get_event_loop().run_in_executor(
                    self.executor,
                    self._run_handler_with_retry,
                    handler,
                    event
                )
                
            except Exception as e:
                self.logger.error(f"❌ Error en handler {handler.name}: {e}")
                
    def _run_handler_with_retry(self, handler: EventHandler, event: Event):
        """Ejecuta handler con reintentos"""
        
        last_error = None
        
        for attempt in range(handler.retry_count + 1):
            try:
                start_time = time.time()
                
                # Ejecutar handler
                if asyncio.iscoroutinefunction(handler.handler_func):
                    # Si es async, ejecutar en event loop
                    loop = asyncio.new_event_loop()
                    asyncio.set_event_loop(loop)
                    try:
                        loop.run_until_complete(handler.handler_func(event))
                    finally:
                        loop.close()
                else:
                    # Si es sync, ejecutar directamente
                    handler.handler_func(event)
                    
                duration = time.time() - start_time
                self.logger.info(f"✅ Handler {handler.name} ejecutado en {duration:.2f}s")
                return
                
            except Exception as e:
                last_error = e
                self.logger.warning(f"⚠️ Handler {handler.name} intento {attempt + 1} falló: {e}")
                
                if attempt < handler.retry_count:
                    time.sleep(2 ** attempt)  # Exponential backoff
                    
        # Si todos los intentos fallaron
        self.logger.error(f"❌ Handler {handler.name} falló después de {handler.retry_count + 1} intentos: {last_error}")
        
        # Publicar evento de error
        self._publish_error_event(handler.name, event, last_error)
        
    async def _execute_automations(self, event: Event):
        """Ejecuta automatizaciones triggered por el evento"""
        
        triggered_automations = [
            auto for auto in self.automations 
            if auto.enabled and auto.trigger_event == event.type
        ]
        
        for automation in triggered_automations:
            try:
                # Ejecutar automatización
                await self._run_automation(automation, event)
                
                # Actualizar última ejecución
                automation.last_executed = datetime.now()
                
            except Exception as e:
                self.logger.error(f"❌ Error en automatización {automation.name}: {e}")
                
    async def _run_automation(self, automation: AutomationAction, event: Event):
        """Ejecuta una automatización específica"""
        
        self.logger.info(f"🤖 Ejecutando automatización: {automation.name}")
        
        start_time = time.time()
        
        try:
            if automation.action_type == "script":
                await self._execute_script_automation(automation, event)
            elif automation.action_type == "webhook":
                await self._execute_webhook_automation(automation, event)
            elif automation.action_type == "notification":
                await self._execute_notification_automation(automation, event)
            elif automation.action_type == "api_call":
                await self._execute_api_call_automation(automation, event)
            else:
                self.logger.warning(f"⚠️ Tipo de automatización desconocido: {automation.action_type}")
                
            duration = time.time() - start_time
            self.logger.info(f"✅ Automatización {automation.name} completada en {duration:.2f}s")
            
        except Exception as e:
            duration = time.time() - start_time
            self.logger.error(f"❌ Automatización {automation.name} falló después de {duration:.2f}s: {e}")
            
            # Publicar evento de fallo
            await self._publish_automation_failure_event(automation, event, e)
            
    async def _execute_script_automation(self, automation: AutomationAction, event: Event):
        """Ejecuta script de automatización"""
        
        script_path = automation.config.get('script_path')
        if not script_path:
            raise ValueError("script_path no configurado")
            
        full_script_path = self.project_root / script_path
        
        if not full_script_path.exists():
            raise FileNotFoundError(f"Script no encontrado: {full_script_path}")
            
        # Ejecutar script
        result = subprocess.run(
            [str(full_script_path)],
            capture_output=True,
            text=True,
            timeout=automation.config.get('timeout', 60)
        )
        
        if result.returncode != 0:
            raise RuntimeError(f"Script falló: {result.stderr}")
            
    async def _execute_webhook_automation(self, automation: AutomationAction, event: Event):
        """Ejecuta webhook de automatización"""
        
        webhook_url = automation.config.get('url')
        if not webhook_url:
            raise ValueError("url no configurada")
            
        payload = {
            'event': asdict(event),
            'automation': automation.name,
            'timestamp': datetime.now().isoformat()
        }
        
        response = requests.post(
            webhook_url,
            json=payload,
            timeout=automation.config.get('timeout', 30)
        )
        
        response.raise_for_status()
        
    async def _execute_notification_automation(self, automation: AutomationAction, event: Event):
        """Ejecuta notificación de automatización"""
        
        channels = automation.config.get('channels', [])
        
        for channel in channels:
            if channel == "email":
                await self._send_email_notification(event, automation)
            elif channel == "slack":
                await self._send_slack_notification(event, automation)
            else:
                self.logger.warning(f"⚠️ Canal de notificación desconocido: {channel}")
                
    async def _send_email_notification(self, event: Event, automation: AutomationAction):
        """Envía notificación por email"""
        
        # Implementación básica - en producción usar servicio real
        self.logger.info(f"📧 Enviando email para evento {event.type}")
        
    async def _send_slack_notification(self, event: Event, automation: AutomationAction):
        """Envía notificación a Slack"""
        
        # Implementación básica - en producción usar webhook real
        self.logger.info(f"💬 Enviando notificación Slack para evento {event.type}")
        
    async def _execute_api_call_automation(self, automation: AutomationAction, event: Event):
        """Ejecuta llamada API de automatización"""
        
        url = automation.config.get('url')
        method = automation.config.get('method', 'POST')
        
        if not url:
            raise ValueError("url no configurada")
            
        payload = {
            'event_data': event.data,
            'event_type': event.type,
            'automation_id': automation.id
        }
        
        response = requests.request(
            method=method,
            url=url,
            json=payload,
            timeout=automation.config.get('timeout', 30)
        )
        
        response.raise_for_status()
        
    def _start_scheduler(self):
        """Inicia scheduler para tareas periódicas"""
        
        # Tarea de limpieza periódica
        schedule.every(1).hours.do(self._periodic_cleanup)
        
        # Tarea de salud del sistema
        schedule.every(5).minutes.do(self._health_check)
        
        # Tarea de backup automático
        schedule.every().day.at("02:00").do(self._trigger_backup)
        
        # Ejecutar scheduler en thread separado
        def run_scheduler():
            while self.is_running:
                schedule.run_pending()
                time.sleep(1)
                
        self.executor.submit(run_scheduler)
        self.logger.info("✅ Scheduler iniciado")
        
    def _periodic_cleanup(self):
        """Limpieza periódica de recursos"""
        
        try:
            self.logger.info("🧹 Ejecutando limpieza periódica...")
            
            # Limpiar logs antiguos
            logs_dir = self.project_root / "logs"
            if logs_dir.exists():
                cutoff_date = datetime.now() - timedelta(days=7)
                
                for log_file in logs_dir.glob("*.log"):
                    if datetime.fromtimestamp(log_file.stat().st_mtime) < cutoff_date:
                        log_file.unlink()
                        
            # Limpiar archivos temporales
            temp_dir = self.project_root / "temp"
            if temp_dir.exists():
                for temp_file in temp_dir.glob("*"):
                    if temp_file.is_file():
                        temp_file.unlink()
                        
            self.logger.info("✅ Limpieza periódica completada")
            
        except Exception as e:
            self.logger.error(f"❌ Error en limpieza periódica: {e}")
            
    def _health_check(self):
        """Verificación de salud del sistema"""
        
        try:
            # Verificar conexión NATS
            if self.nc and not self.nc.is_closed:
                self.logger.info("✅ NATS connection healthy")
            else:
                self.logger.warning("⚠️ NATS connection unhealthy")
                
            # Verificar servicios críticos
            services = ['bff-nestjs', 'erpnext-app', 'postgres', 'redis', 'nats']
            
            for service in services:
                try:
                    result = subprocess.run(
                        ["docker", "ps", "--filter", f"name=erp-{service}", "--format", "{{.Status}}"],
                        capture_output=True,
                        text=True,
                        timeout=10
                    )
                    
                    if "Up" in result.stdout:
                        self.logger.info(f"✅ {service} healthy")
                    else:
                        self.logger.warning(f"⚠️ {service} unhealthy")
                        
                except Exception as e:
                    self.logger.error(f"❌ Error checking {service}: {e}")
                    
        except Exception as e:
            self.logger.error(f"❌ Error en health check: {e}")
            
    def _trigger_backup(self):
        """Dispara backup automático"""
        
        try:
            self.logger.info("💾 Disparando backup automático...")
            
            # Publicar evento de backup
            asyncio.create_task(self._publish_event(
                event_type="system.backup.required",
                data={
                    "type": "scheduled",
                    "timestamp": datetime.now().isoformat()
                }
            ))
            
        except Exception as e:
            self.logger.error(f"❌ Error disparando backup: {e}")
            
    async def _publish_event(self, event_type: str, data: Dict[str, Any], reply_to: str = None):
        """Publica un evento"""
        
        if not self.nc:
            self.logger.warning("⚠️ NATS no disponible para publicar evento")
            return
            
        event = Event(
            id=f"evt_{int(time.time())}",
            type=event_type,
            source="reactive_agent",
            timestamp=datetime.now(),
            data=data,
            reply_to=reply_to
        )
        
        subject = f"erp.{event_type}"
        
        await self.nc.publish(
            subject,
            json.dumps(asdict(event)).encode()
        )
        
        self.logger.info(f"📤 Evento publicado: {event_type}")
        
    def _publish_error_event(self, handler_name: str, original_event: Event, error: Exception):
        """Publica evento de error"""
        
        try:
            asyncio.create_task(self._publish_event(
                event_type="system.error",
                data={
                    "handler": handler_name,
                    "original_event": asdict(original_event),
                    "error": str(error),
                    "timestamp": datetime.now().isoformat()
                }
            ))
        except Exception as e:
            self.logger.error(f"❌ Error publicando evento de error: {e}")
            
    async def _publish_automation_failure_event(self, automation: AutomationAction, event: Event, error: Exception):
        """Publica evento de fallo de automatización"""
        
        await self._publish_event(
            event_type="automation.failed",
            data={
                "automation_id": automation.id,
                "automation_name": automation.name,
                "trigger_event": event.type,
                "error": str(error),
                "timestamp": datetime.now().isoformat()
            }
        )
        
    # Handlers por defecto
    async def _handle_system_error(self, event: Event):
        """Handler para errores del sistema"""
        
        error_data = event.data
        self.logger.error(f"🚨 Error del sistema: {error_data}")
        
        # Aquí se podría enviar alerta, crear ticket, etc.
        
    async def _handle_erp_change(self, event: Event):
        """Handler para cambios en ERPNext"""
        
        change_data = event.data
        self.logger.info(f"🔄 Cambio en ERP: {change_data}")
        
        # Aquí se podría sincronizar con otros sistemas, invalidar caché, etc.
        
    async def _handle_user_action(self, event: Event):
        """Handler para acciones de usuario"""
        
        action_data = event.data
        self.logger.info(f"👤 Acción de usuario: {action_data}")
        
        # Aquí se podría actualizar métricas, enviar notificaciones, etc.
        
    async def _handle_notification(self, event: Event):
        """Handler para notificaciones"""
        
        notification_data = event.data
        self.logger.info(f"📢 Notificación: {notification_data}")
        
        # Procesar y enviar notificación
        
    # Callbacks de NATS
    def _error_callback(self, e):
        """Callback de error de NATS"""
        self.logger.error(f"❌ Error NATS: {e}")
        
    def _reconnect_callback(self):
        """Callback de reconexión de NATS"""
        self.logger.info("🔄 Reconectado a NATS")
        
    def _closed_callback(self):
        """Callback de cierre de NATS"""
        self.logger.info("🔌 Conexión NATS cerrada")

# Ejemplo de uso
if __name__ == "__main__":
    async def main():
        agent = ReactiveAgent()
        
        try:
            # Iniciar agente
            success = await agent.start()
            
            if success:
                print("🔌 Reactive Agent iniciado. Presione Ctrl+C para detener.")
                
                # Mantener corriendo
                while agent.is_running:
                    await asyncio.sleep(1)
            else:
                print("❌ No se pudo iniciar el Reactive Agent")
                
        except KeyboardInterrupt:
            print("\n🛑 Deteniendo Reactive Agent...")
        finally:
            await agent.stop()
            
    if NATS_AVAILABLE:
        asyncio.run(main())
    else:
        print("❌ NATS no disponible. Instale con: pip install nats")
